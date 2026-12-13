import { z } from "zod";

export const registerSchema = {
  body: z.object({
    username: z
      .string()
      .trim()
      .min(2, "Username must be at least 2 characters")
      .max(40, "Username must be at most 40 characters")
      .regex(/^[a-zA-Z0-9_-]+$/, "Username may only contain letters, numbers, underscores, and hyphens"),
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required")
      .max(80, "Display name must be at most 80 characters"),
    email: z.string().trim().email("Valid email is required").max(255),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
  }),
};

export const loginSchema = {
  body: z.object({
    identifier: z.string().trim().min(1, "Email or username is required"),
    password: z.string().min(1, "Password is required"),
  }),
};
