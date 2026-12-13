import { z } from "zod";

const proposalSchema = z.object({
  summary: z.string().min(1).max(300),
  changes: z
    .array(
      z.object({
        fileId: z.string().min(1),
        operation: z.enum(["replace"]).default("replace"),
        originalText: z.string().min(1),
        replacementText: z.string(),
      })
    )
    .min(1)
    .max(5),
});

export function extractEditProposals(responseText, allowedFileIds = new Set()) {
  const regex = /```json:proposal\s*([\s\S]*?)```/g;
  const validProposals = [];
  let match;

  while ((match = regex.exec(responseText)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const validated = proposalSchema.safeParse(parsed);
      if (!validated.success) continue;

      const filteredChanges = validated.data.changes.filter((c) =>
        allowedFileIds.has(c.fileId)
      );
      if (filteredChanges.length > 0) {
        validProposals.push({
          summary: validated.data.summary,
          changes: filteredChanges,
        });
      }
    } catch {
      // Ignore malformed JSON blocks from model output
    }
  }

  return validProposals;
}
