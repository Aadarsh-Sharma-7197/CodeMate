import { emitToWorkspace } from "../../sockets/socketServer.js";
import * as checkpointsService from "./checkpoints.service.js";

export async function create(req, res, next) {
  try {
    const checkpoint = await checkpointsService.createCheckpoint(
      req.workspace.id,
      req.user.id,
      req.body
    );
    emitToWorkspace(req.workspace.id, "checkpoint:created", { checkpoint });
    res.status(201).json({ success: true, data: { checkpoint } });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const checkpoints = await checkpointsService.listCheckpoints(
      req.workspace.id,
      req.query.fileId || null
    );
    res.status(200).json({ success: true, data: { checkpoints } });
  } catch (err) {
    next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const checkpoint = await checkpointsService.getCheckpointDetail(
      req.workspace.id,
      req.params.checkpointId
    );
    res.status(200).json({ success: true, data: { checkpoint } });
  } catch (err) {
    next(err);
  }
}

export async function restore(req, res, next) {
  try {
    const result = await checkpointsService.restoreCheckpoint(
      req.workspace.id,
      req.params.checkpointId,
      req.user.id
    );
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}
