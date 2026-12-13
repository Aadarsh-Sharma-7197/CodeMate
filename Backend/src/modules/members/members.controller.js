import { emitToWorkspace, syncWorkspaceMemberAcrossInstances } from "../../sockets/socketServer.js";
import * as membersService from "./members.service.js";

export async function list(req, res, next) {
  try {
    const members = await membersService.listMembers(req.workspace.id);
    res.status(200).json({ success: true, data: { members } });
  } catch (err) {
    next(err);
  }
}

export async function updateRole(req, res, next) {
  try {
    const member = await membersService.updateMemberRole(
      req.workspace.id,
      req.params.memberId,
      req.body.role,
      req.user.id
    );
    emitToWorkspace(req.workspace.id, "workspace:member-updated", { member });
    syncWorkspaceMemberAcrossInstances(req.workspace.id, member.userId, member.role);
    res.status(200).json({ success: true, data: { member } });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const removedUserId = await membersService.removeMember(
      req.workspace.id,
      req.params.memberId,
      req.user.id
    );
    emitToWorkspace(req.workspace.id, "workspace:member-removed", {
      memberId: req.params.memberId,
      userId: removedUserId,
    });
    syncWorkspaceMemberAcrossInstances(req.workspace.id, removedUserId, null);
    res.status(200).json({ success: true, message: "Member removed" });
  } catch (err) {
    next(err);
  }
}

export async function leave(req, res, next) {
  try {
    await membersService.leaveWorkspace(req.workspace.id, req.membership);
    res.status(200).json({ success: true, message: "Left workspace" });
  } catch (err) {
    next(err);
  }
}
