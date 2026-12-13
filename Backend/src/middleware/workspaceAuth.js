import mongoose from "mongoose";
import { Workspace, WorkspaceMember } from "../database/models/index.js";
import { BadRequestError, ForbiddenError, NotFoundError } from "../errors/AppError.js";

export function requireWorkspaceMember(allowedRoles = ["OWNER", "EDITOR", "VIEWER"]) {
  return async (req, _res, next) => {
    try {
      const { workspaceId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
        throw new BadRequestError("Invalid workspace ID");
      }

      const workspace = await Workspace.findById(workspaceId).lean();
      if (!workspace) {
        throw new NotFoundError("Workspace not found");
      }

      const membership = await WorkspaceMember.findOne({
        workspaceId,
        userId: req.user.id,
      }).lean();

      if (!membership) {
        throw new ForbiddenError("You are not a member of this workspace");
      }

      if (!allowedRoles.includes(membership.role)) {
        throw new ForbiddenError("Insufficient workspace permissions");
      }

      req.workspace = {
        ...workspace,
        id: workspace._id.toString(),
        ownerId: workspace.ownerId.toString(),
      };
      req.membership = {
        ...membership,
        id: membership._id.toString(),
        workspaceId: membership.workspaceId.toString(),
        userId: membership.userId.toString(),
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
