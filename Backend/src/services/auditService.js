import { AuditEvent } from "../database/models/index.js";
import { logger } from "../config/logger.js";

export async function recordAuditEvent({
  workspaceId = null,
  actorId = null,
  action,
  targetType = null,
  targetId = null,
  metadata = null,
}) {
  try {
    await AuditEvent.create({
      workspaceId,
      actorId,
      action,
      targetType,
      targetId: targetId ? String(targetId) : null,
      metadata,
    });
  } catch (err) {
    logger.warn({ err, action }, "Failed to record audit event");
  }
}
