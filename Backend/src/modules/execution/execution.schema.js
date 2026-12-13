import { z } from "zod";

export const createExecutionSchema = {
  body: z.object({
    fileId: z.string().nullable().optional().default(null),
    language: z.enum(["javascript", "python", "java", "c", "cpp"]),
    sourceCode: z.string().min(1, "Source code cannot be empty").max(100_000, "Source code exceeds 100KB limit"),
    stdin: z.string().max(65_536, "Standard input exceeds 64KB limit").optional().default(""),
  }),
};
