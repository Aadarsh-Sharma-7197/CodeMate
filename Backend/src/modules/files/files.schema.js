import { z } from "zod";
import { EXECUTABLE_LANGUAGES } from "../../utils/languages.js";

const INVALID_NAME_REGEX = /[\\/\0<>:"|?*]/;

export const fileNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(120, "Name must be at most 120 characters")
  .refine((val) => val !== "." && val !== "..", "Invalid file or folder name")
  .refine((val) => !INVALID_NAME_REGEX.test(val), "Name contains invalid characters")
  .refine((val) => !val.includes(".."), "Path traversal is not allowed");

export const createFileSchema = {
  body: z.object({
    name: fileNameSchema,
    type: z.enum(["FILE", "FOLDER"]).default("FILE"),
    parentId: z.string().nullable().optional().default(null),
    language: z.string().trim().max(32).optional(),
    initialContent: z.string().max(500000).optional().default(""),
  }),
};

export const updateFileSchema = {
  body: z.object({
    name: fileNameSchema.optional(),
    language: z.string().trim().min(1).max(32).optional(),
  }),
};

export const openLanguageFileSchema = {
  body: z.object({ language: z.enum(EXECUTABLE_LANGUAGES) }),
};
