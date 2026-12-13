import { z } from "zod";

export const createMessageSchema = {
  body: z.object({
    content: z.string().trim().min(1, "Message cannot be empty").max(2000),
  }),
};
