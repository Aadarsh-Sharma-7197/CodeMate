import { env } from "../../config/env.js";
import { authenticateToken, setSessionCookie } from "../../middleware/auth.js";
import * as invitationsService from "./invitations.service.js";

export async function create(req, res, next) {
  try {
    const invitation = await invitationsService.createInvitation(
      req.workspace.id,
      req.user.id,
      req.body
    );
    res.status(201).json({ success: true, data: { invitation } });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const invitations = await invitationsService.listInvitations(req.workspace.id);
    res.status(200).json({ success: true, data: { invitations } });
  } catch (err) {
    next(err);
  }
}

export async function revoke(req, res, next) {
  try {
    const invitation = await invitationsService.revokeInvitation(
      req.workspace.id,
      req.params.inviteId,
      req.user.id
    );
    res.status(200).json({ success: true, data: { invitation } });
  } catch (err) {
    next(err);
  }
}

export async function preview(req, res, next) {
  try {
    const invitation = await invitationsService.getInvitationPreview(req.params.token);
    res.status(200).json({ success: true, data: { invitation } });
  } catch (err) {
    next(err);
  }
}

export async function accept(req, res, next) {
  try {
    let currentUser = null;
    const existingToken = req.cookies?.[env.COOKIE_NAME];
    if (existingToken) {
      try {
        const auth = await authenticateToken(existingToken);
        currentUser = auth.user;
      } catch {
        currentUser = null;
      }
    }

    const result = await invitationsService.acceptInvitation(
      req.params.token,
      currentUser,
      req.body,
      {
        userAgent: req.headers["user-agent"] || null,
        ipAddress: req.ip || null,
      }
    );

    if (result.guestToken) {
      setSessionCookie(res, result.guestToken);
    }

    res.status(200).json({
      success: true,
      data: {
        workspaceId: result.workspaceId,
        role: result.role,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
}
