import { z } from "zod";

export const createInvitationSchema = {
  body: z.object({
    role: z.enum(["EDITOR", "VIEWER"]).default("EDITOR"),
    allowGuest: z.boolean().optional().default(false),
    maxUses: z.number().int().min(1).max(100).nullable().optional().default(null),
    expiresInHours: z.number().int().min(1).max(720).nullable().optional().default(72),
  }),
};

export const acceptInvitationSchema = {
  body: z
    .object({
      guestName: z.string().trim().min(1).max(40).optional(),
    })
    .optional()
    .default({}),
};
