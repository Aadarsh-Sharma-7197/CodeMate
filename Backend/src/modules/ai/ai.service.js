import mongoose from "mongoose";
import { env } from "../../config/env.js";
import {
  AiConversation,
  AiEditProposal,
  AiMessage,
  Workspace,
  WorkspaceMember,
} from "../../database/models/index.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../errors/AppError.js";
import { getDocManager } from "../collaboration/docManager.js";
import { reconstructFileText } from "../files/files.service.js";
import { buildWorkspaceContext } from "./context-builder.js";
import { extractEditProposals } from "./edit-validator.js";
import { buildSystemInstruction, buildUserPrompt } from "./prompt-builder.js";
import { getAiProvider } from "./providers/gemini.provider.js";
import { acquireAiSlot, recordAiUsage } from "./usage.service.js";

async function assertWorkspaceAccess(workspaceId, userId) {
  if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
    throw new BadRequestError("Invalid workspace ID");
  }
  const [workspace, membership] = await Promise.all([
    Workspace.findById(workspaceId).lean(),
    WorkspaceMember.findOne({ workspaceId, userId }).lean(),
  ]);
  if (!workspace) throw new NotFoundError("Workspace not found");
  if (!membership) throw new ForbiddenError("You are not a member of this workspace");

  return {
    workspace,
    role: membership.role,
    aiPolicy: workspace.aiPolicy || "ENABLED",
  };
}

function assertActionAllowedByPolicy(action, aiPolicy) {
  if (aiPolicy === "DISABLED") {
    throw new ForbiddenError("AI Mate is disabled for this workspace", "AI_DISABLED");
  }
  if (aiPolicy === "EXPLAIN_ONLY" && ["debug", "generate-tests", "complete"].includes(action)) {
    throw new ForbiddenError(
      "Workspace interview policy restricts AI Mate to explanations only",
      "AI_POLICY_RESTRICTED"
    );
  }
}

export async function streamAiResponse({ userId, input, signal, onStart, onChunk }) {
  const { aiPolicy, role } = await assertWorkspaceAccess(input.workspaceId, userId);
  assertActionAllowedByPolicy(input.action, aiPolicy);

  const provider = getAiProvider();
  provider._ensureConfigured?.();
  const releaseSlot = await acquireAiSlot(userId);
  const modelName = provider.model || env.AI_MODEL;

  let conversation;
  if (input.conversationId) {
    if (!mongoose.Types.ObjectId.isValid(input.conversationId)) {
      await releaseSlot();
      throw new BadRequestError("Invalid conversation ID");
    }
    conversation = await AiConversation.findOne({
      _id: input.conversationId,
      workspaceId: input.workspaceId,
      userId,
    });
    if (!conversation) {
      await releaseSlot();
      throw new NotFoundError("Conversation not found");
    }
  } else {
    conversation = await AiConversation.create({
      workspaceId: input.workspaceId,
      userId,
      title: input.prompt.slice(0, 60),
    });
  }

  const history = await AiMessage.find({ conversationId: conversation._id })
    .sort({ createdAt: 1 })
    .limit(12)
    .lean();

  const context = await buildWorkspaceContext({
    workspaceId: input.workspaceId,
    activeFileId: input.activeFileId,
    attachedFileIds: input.attachedFileIds,
    selectedCode: input.selectedCode,
    includeExecutionId: input.includeExecutionId,
  });

  const userMsg = await AiMessage.create({
    conversationId: conversation._id,
    role: "user",
    action: input.action,
    content: input.prompt,
    contextFiles: context.attachedFiles.map((f) => f.name),
  });

  const systemInstruction = buildSystemInstruction({
    action: input.action,
    aiPolicy,
    explainLevel: input.explainLevel,
  });
  const contents = buildUserPrompt({
    prompt: input.prompt,
    context,
    history,
  });

  let fullText = "";
  let lastUsage = null;
  let status = "SUCCESS";

  onStart?.();

  try {
    for await (const chunk of provider.generateStream({
      systemInstruction,
      contents,
      maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
      signal,
    })) {
      fullText += chunk.text;
      if (chunk.usageMetadata) lastUsage = chunk.usageMetadata;
      onChunk(chunk.text);
    }

    if (signal?.aborted) {
      status = "CANCELLED";
    }
  } catch (err) {
    status = "ERROR";
    await recordAiUsage({
      userId,
      workspaceId: input.workspaceId,
      provider: env.AI_PROVIDER,
      model: modelName,
      action: input.action,
      status,
    });
    await releaseSlot();
    throw err;
  }

  await releaseSlot();

  // Extract proposals only when policy is ENABLED and user can edit
  let savedProposals = [];
  if (aiPolicy === "ENABLED" && role !== "VIEWER" && fullText) {
    const allowedIds = new Set(context.attachedFiles.map((f) => f.id));
    const parsed = extractEditProposals(fullText, allowedIds);

    for (const p of parsed) {
      for (const ch of p.changes) {
        const created = await AiEditProposal.create({
          conversationId: conversation._id,
          workspaceId: input.workspaceId,
          fileId: ch.fileId,
          userId,
          summary: p.summary,
          originalText: ch.originalText,
          replacementText: ch.replacementText,
          status: "PENDING",
        });
        savedProposals.push({
          id: created._id.toString(),
          fileId: created.fileId.toString(),
          summary: created.summary,
          originalText: created.originalText,
          replacementText: created.replacementText,
          status: created.status,
        });
      }
    }
  }

  const assistantMsg = await AiMessage.create({
    conversationId: conversation._id,
    role: "assistant",
    action: input.action,
    content: fullText || "(Cancelled)",
    proposals: savedProposals,
  });

  await recordAiUsage({
    userId,
    workspaceId: input.workspaceId,
    provider: env.AI_PROVIDER,
    model: modelName,
    action: input.action,
    status,
    inputTokens: lastUsage?.promptTokenCount || 0,
    outputTokens: lastUsage?.candidatesTokenCount || 0,
  });

  return {
    conversationId: conversation._id.toString(),
    userMessageId: userMsg._id.toString(),
    assistantMessage: {
      id: assistantMsg._id.toString(),
      role: "assistant",
      action: assistantMsg.action,
      content: assistantMsg.content,
      proposals: savedProposals,
      createdAt: assistantMsg.createdAt,
    },
    excludedSensitive: context.excludedSensitive,
  };
}

export async function generateInlineCompletion(userId, input) {
  const { aiPolicy, role } = await assertWorkspaceAccess(input.workspaceId, userId);
  if (role === "VIEWER") {
    throw new ForbiddenError("Viewers cannot request code completions");
  }
  assertActionAllowedByPolicy("complete", aiPolicy);

  const releaseSlot = await acquireAiSlot(userId);
  try {
    const provider = getAiProvider();
    const systemInstruction = buildSystemInstruction({ action: "complete", aiPolicy });
    const contents = `Language: ${input.language}\nCode before cursor:\n${input.prefix.slice(-2000)}\nCode after cursor:\n${input.suffix.slice(0, 500)}\n\nCompletion:`;
    const result = await provider.generate({
      systemInstruction,
      contents,
      maxOutputTokens: 128,
    });
    return { completion: result.text };
  } finally {
    await releaseSlot();
  }
}

export async function resolveProposal(userId, proposalId, decision) {
  if (!mongoose.Types.ObjectId.isValid(proposalId)) {
    throw new BadRequestError("Invalid proposal ID");
  }

  const proposal = await AiEditProposal.findOne({ _id: proposalId, userId });
  if (!proposal) {
    throw new NotFoundError("AI edit proposal not found");
  }

  const { role, workspace } = await assertWorkspaceAccess(proposal.workspaceId.toString(), userId);
  if (role === "VIEWER" || (workspace.editingLocked && role !== "OWNER")) {
    throw new ForbiddenError("Read-only members cannot accept AI code edits");
  }

  if (decision === "ACCEPTED") {
    const currentText = await reconstructFileText(proposal.fileId, getDocManager());
    if (!currentText.includes(proposal.originalText)) {
      throw new ConflictError(
        "The file changed while this suggestion was pending. Please regenerate the suggestion.",
        "STALE_PROPOSAL"
      );
    }
  }

  proposal.status = decision;
  await proposal.save();

  return {
    id: proposal._id.toString(),
    status: proposal.status,
    fileId: proposal.fileId.toString(),
  };
}

export async function listConversations(userId, workspaceId) {
  await assertWorkspaceAccess(workspaceId, userId);
  const convos = await AiConversation.find({ workspaceId, userId })
    .sort({ updatedAt: -1 })
    .limit(30)
    .lean();

  return convos.map((c) => ({
    id: c._id.toString(),
    title: c.title,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
}

export async function getConversationMessages(userId, conversationId) {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    throw new BadRequestError("Invalid conversation ID");
  }
  const convo = await AiConversation.findOne({ _id: conversationId, userId }).lean();
  if (!convo) throw new NotFoundError("Conversation not found");

  const messages = await AiMessage.find({ conversationId }).sort({ createdAt: 1 }).lean();
  return {
    conversation: {
      id: convo._id.toString(),
      workspaceId: convo.workspaceId.toString(),
      title: convo.title,
    },
    messages: messages.map((m) => ({
      id: m._id.toString(),
      role: m.role,
      action: m.action,
      content: m.content,
      contextFiles: m.contextFiles,
      proposals: m.proposals || [],
      createdAt: m.createdAt,
    })),
  };
}

export async function deleteConversation(userId, conversationId) {
  if (!mongoose.Types.ObjectId.isValid(conversationId)) {
    throw new BadRequestError("Invalid conversation ID");
  }
  const convo = await AiConversation.findOneAndDelete({ _id: conversationId, userId });
  if (!convo) throw new NotFoundError("Conversation not found");
  await AiMessage.deleteMany({ conversationId });
}
