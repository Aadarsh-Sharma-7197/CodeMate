import { apiRequest } from "../../services/apiClient.js";

export const workspaceIdeApi = {
  listFiles: (wsId) => apiRequest(`/workspaces/${wsId}/files`),
  createFile: (wsId, payload) =>
    apiRequest(`/workspaces/${wsId}/files`, { method: "POST", body: payload }),
  openLanguageFile: (wsId, language) =>
    apiRequest(`/workspaces/${wsId}/files/language`, { method: "POST", body: { language } }),
  updateFile: (wsId, fileId, payload) =>
    apiRequest(`/workspaces/${wsId}/files/${fileId}`, { method: "PATCH", body: payload }),
  deleteFile: (wsId, fileId) =>
    apiRequest(`/workspaces/${wsId}/files/${fileId}`, { method: "DELETE" }),
  getFileContent: (wsId, fileId) =>
    apiRequest(`/workspaces/${wsId}/files/${fileId}/content`),

  listCheckpoints: (wsId, fileId) =>
    apiRequest(`/workspaces/${wsId}/checkpoints${fileId ? `?fileId=${fileId}` : ""}`),
  createCheckpoint: (wsId, payload) =>
    apiRequest(`/workspaces/${wsId}/checkpoints`, { method: "POST", body: payload }),
  getCheckpoint: (wsId, cpId) =>
    apiRequest(`/workspaces/${wsId}/checkpoints/${cpId}`),
  restoreCheckpoint: (wsId, cpId) =>
    apiRequest(`/workspaces/${wsId}/checkpoints/${cpId}/restore`, { method: "POST", body: {} }),

  runExecution: (wsId, payload, signal) =>
    apiRequest(`/workspaces/${wsId}/executions`, { method: "POST", body: payload, signal }),
  getExecution: (wsId, jobId, signal) =>
    apiRequest(`/workspaces/${wsId}/executions/${jobId}`, { signal }),
  listExecutions: (wsId) => apiRequest(`/workspaces/${wsId}/executions`),

  listMessages: (wsId) => apiRequest(`/workspaces/${wsId}/messages`),
  sendMessage: (wsId, content) =>
    apiRequest(`/workspaces/${wsId}/messages`, { method: "POST", body: { content } }),
};
