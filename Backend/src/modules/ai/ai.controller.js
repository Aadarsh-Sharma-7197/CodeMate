import * as aiService from "./ai.service.js";
import { getUserAiUsage } from "./usage.service.js";

export async function stream(req, res, next) {
  const abortController = new AbortController();
  req.on("close", () => abortController.abort());

  const sendEvent = (event, data) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const result = await aiService.streamAiResponse({
      userId: req.user.id,
      input: req.body,
      signal: abortController.signal,
      onStart: () => {
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Connection", "keep-alive");
      },
      onChunk: (text) => sendEvent("delta", { text }),
    });

    sendEvent("done", result);
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      return next(err);
    }
    sendEvent("error", {
      code: err.code || "AI_ERROR",
      message: err.message || "AI request failed",
    });
    res.end();
  }
}

export async function complete(req, res, next) {
  try {
    const result = await aiService.generateInlineCompletion(req.user.id, req.body);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function resolveProposal(req, res, next) {
  try {
    const proposal = await aiService.resolveProposal(
      req.user.id,
      req.params.proposalId,
      req.body.decision
    );
    res.status(200).json({ success: true, data: { proposal } });
  } catch (err) {
    next(err);
  }
}

export async function listConversations(req, res, next) {
  try {
    const { workspaceId } = req.query;
    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "workspaceId query parameter is required" },
      });
    }
    const conversations = await aiService.listConversations(req.user.id, workspaceId);
    res.status(200).json({ success: true, data: { conversations } });
  } catch (err) {
    next(err);
  }
}

export async function getConversation(req, res, next) {
  try {
    const data = await aiService.getConversationMessages(req.user.id, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(req, res, next) {
  try {
    await aiService.deleteConversation(req.user.id, req.params.id);
    res.status(200).json({ success: true, message: "Conversation deleted" });
  } catch (err) {
    next(err);
  }
}

export async function getUsage(req, res, next) {
  try {
    const usage = await getUserAiUsage(req.user.id, req.query.workspaceId || null);
    res.status(200).json({ success: true, data: { usage } });
  } catch (err) {
    next(err);
  }
}
