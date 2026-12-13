import { z } from "zod";

export const createCheckpointSchema = {
  body: z.object({
    fileId: z.string().min(1, "fileId is required"),
    name: z.string().trim().min(1, "Checkpoint name is required").max(120),
  }),
};
