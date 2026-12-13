import { z } from "zod";

export const updateMemberSchema = {
  body: z.object({
    role: z.enum(["EDITOR", "VIEWER"]),
  }),
};
