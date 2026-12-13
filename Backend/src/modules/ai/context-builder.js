import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { ExecutionJob, WorkspaceFile } from "../../database/models/index.js";
import { getDocManager } from "../collaboration/docManager.js";
import { reconstructFileText } from "../files/files.service.js";

const SENSITIVE_NAME_PATTERNS = [
  /^\.env(\..+)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /secret/i,
  /credential/i,
  /id_rsa/i,
];

export function isSensitiveFilename(name = "") {
  return SENSITIVE_NAME_PATTERNS.some((re) => re.test(name.trim()));
}

export async function buildWorkspaceContext({
  workspaceId,
  activeFileId = null,
  attachedFileIds = [],
  selectedCode = "",
  includeExecutionId = null,
}) {
  const maxChars = (env.AI_MAX_CONTEXT_TOKENS || 16000) * 4;
  let remainingChars = maxChars;

  const allFiles = await WorkspaceFile.find({ workspaceId, isDeleted: false })
    .select("_id name type language parentId")
    .lean();

  const fileMap = new Map(allFiles.map((f) => [f._id.toString(), f]));
  const treeSummary = allFiles
    .filter((f) => !isSensitiveFilename(f.name))
    .slice(0, 80)
    .map((f) => `${f.type === "FOLDER" ? "[DIR]" : "[FILE]"} ${f.name} (id:${f._id.toString()})`)
    .join("\n");

  const requestedIds = Array.from(
    new Set([activeFileId, ...attachedFileIds].filter((id) => id && mongoose.Types.ObjectId.isValid(id)))
  );

  const attachedFiles = [];
  const excludedSensitive = [];
  const docManager = getDocManager();

  for (const fileId of requestedIds) {
    const file = fileMap.get(fileId);
    if (!file || file.type !== "FILE") continue;

    if (isSensitiveFilename(file.name)) {
      excludedSensitive.push(file.name);
      continue;
    }

    if (remainingChars <= 0) break;

    const fullText = await reconstructFileText(file._id, docManager);
    const clipped = fullText.slice(0, Math.min(remainingChars, 16000));
    remainingChars -= clipped.length;

    attachedFiles.push({
      id: file._id.toString(),
      name: file.name,
      language: file.language || "plaintext",
      content: clipped,
      truncated: fullText.length > clipped.length,
    });
  }

  let executionContext = null;
  if (includeExecutionId && mongoose.Types.ObjectId.isValid(includeExecutionId)) {
    const job = await ExecutionJob.findOne({ _id: includeExecutionId, workspaceId }).lean();
    if (job) {
      executionContext = {
        language: job.language,
        status: job.status,
        stdin: (job.stdin || "").slice(0, 1000),
        stdout: (job.stdout || "").slice(0, 2000),
        stderr: (job.stderr || "").slice(0, 2000),
        compileOutput: (job.compileOutput || "").slice(0, 2000),
      };
    }
  }

  return {
    treeSummary,
    attachedFiles,
    excludedSensitive,
    selectedCode: (selectedCode || "").slice(0, 8000),
    executionContext,
  };
}
