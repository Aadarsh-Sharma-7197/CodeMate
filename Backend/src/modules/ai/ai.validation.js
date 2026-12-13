import { z } from "zod";

export const aiStreamSchema = {
  body: z.object({
    workspaceId: z.string().min(1),
    conversationId: z.string().nullable().optional().default(null),
    action: z.enum(["chat", "explain", "debug", "review", "generate-tests"]).default("chat"),
    prompt: z.string().trim().min(1, "Prompt is required").max(8000),
    activeFileId: z.string().nullable().optional().default(null),
    attachedFileIds: z.array(z.string()).max(6).optional().default([]),
    selectedCode: z.string().max(8000).optional().default(""),
    includeExecutionId: z.string().nullable().optional().default(null),
    explainLevel: z.enum(["beginner", "intermediate", "advanced"]).optional().default("intermediate"),
  }),
};

export const aiCompleteSchema = {
  body: z.object({
    workspaceId: z.string().min(1),
    fileId: z.string().min(1),
    prefix: z.string().max(4000),
    suffix: z.string().max(2000).optional().default(""),
    language: z.string().max(32).optional().default("javascript"),
  }),
};

export const resolveProposalSchema = {
  body: z.object({
    decision: z.enum(["ACCEPTED", "REJECTED"]),
  }),
};
