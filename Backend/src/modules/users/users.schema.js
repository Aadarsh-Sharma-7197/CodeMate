import { z } from "zod";

export const updateProfileSchema = {
  body: z.object({
    displayName: z.string().trim().min(1).max(80).optional(),
    avatarUrl: z.string().url().max(512).nullable().optional(),
  }),
};

export const updatePreferencesSchema = {
  body: z.object({
    theme: z.enum(["codemate-light", "codemate-dark", "vs-dark", "hc-black"]).optional(),
    fontSize: z.number().int().min(10).max(28).optional(),
    tabSize: z.union([z.literal(2), z.literal(4), z.literal(8)]).optional(),
    wordWrap: z.boolean().optional(),
    minimapEnabled: z.boolean().optional(),
  }),
};
