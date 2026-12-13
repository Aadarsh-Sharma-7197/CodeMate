import { ChatMessage, User } from "../../database/models/index.js";

function formatMessage(msg, userMap = new Map()) {
  const sender = msg.userId ? userMap.get(msg.userId.toString()) : null;
  return {
    id: msg._id.toString(),
    workspaceId: msg.workspaceId.toString(),
    type: msg.type,
    content: msg.content,
    sender: sender
      ? {
          id: sender._id.toString(),
          username: sender.username,
          displayName: sender.displayName,
          isGuest: Boolean(sender.isGuest),
        }
      : null,
    createdAt: msg.createdAt,
  };
}

export async function listMessages(workspaceId, { limit = 50, before = null } = {}) {
  const query = { workspaceId };
  if (before) {
    const beforeDate = new Date(before);
    if (!Number.isNaN(beforeDate.getTime())) {
      query.createdAt = { $lt: beforeDate };
    }
  }

  const messages = await ChatMessage.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(100, Math.max(1, Number(limit) || 50)))
    .lean();

  const userIds = messages.map((m) => m.userId).filter(Boolean);
  const users = await User.find({ _id: { $in: userIds } }).lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return messages.reverse().map((m) => formatMessage(m, userMap));
}

export async function createMessage(workspaceId, user, content) {
  const msg = await ChatMessage.create({
    workspaceId,
    userId: user.id,
    type: "USER",
    content,
  });

  const userMap = new Map([
    [
      user.id,
      {
        _id: user.id,
        username: user.username,
        displayName: user.displayName,
        isGuest: user.isGuest,
      },
    ],
  ]);

  return formatMessage(msg, userMap);
}
