import { emitToWorkspace } from "../../sockets/socketServer.js";
import * as chatService from "./chat.service.js";

export async function list(req, res, next) {
  try {
    const messages = await chatService.listMessages(req.workspace.id, {
      limit: req.query.limit,
      before: req.query.before,
    });
    res.status(200).json({ success: true, data: { messages } });
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    const message = await chatService.createMessage(
      req.workspace.id,
      req.user,
      req.body.content
    );
    emitToWorkspace(req.workspace.id, "chat:message", { message });
    res.status(201).json({ success: true, data: { message } });
  } catch (err) {
    next(err);
  }
}
