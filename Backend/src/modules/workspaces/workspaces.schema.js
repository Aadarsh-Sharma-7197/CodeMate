import { z } from "zod";

export const createWorkspaceSchema = {
  body: z.object({
    name: z.string().trim().min(1, "Workspace name is required").max(100),
    description: z.string().trim().max(500).optional().default(""),
    defaultLanguage: z
      .enum([
        "javascript",
        "typescript",
        "python",
        "java",
        "c",
        "cpp",
        "go",
        "html",
        "css",
        "json",
        "markdown",
        "sql",
      ])
      .optional()
      .default("javascript"),
    visibility: z.enum(["PRIVATE", "INVITE_ONLY"]).optional().default("INVITE_ONLY"),
    mode: z.enum(["STANDARD", "INTERVIEW"]).optional().default("STANDARD"),
    problemStatement: z.string().max(10000).optional().default(""),
  }),
};

export const updateWorkspaceSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    defaultLanguage: z.string().trim().min(1).max(32).optional(),
    visibility: z.enum(["PRIVATE", "INVITE_ONLY"]).optional(),
    mode: z.enum(["STANDARD", "INTERVIEW"]).optional(),
    problemStatement: z.string().max(10000).optional(),
    interviewerNotes: z.string().max(10000).optional(),
    editingLocked: z.boolean().optional(),
    aiPolicy: z.enum(["ENABLED", "HINT_ONLY", "EXPLAIN_ONLY", "DISABLED"]).optional(),
    sessionEndsAt: z.string().datetime().nullable().optional(),
  }),
};
