import { apiRequest } from "../../services/apiClient.js";

export const workspacesApi = {
  list: () => apiRequest("/workspaces"),
  get: (id) => apiRequest(`/workspaces/${id}`),
  create: (payload) => apiRequest("/workspaces", { method: "POST", body: payload }),
  update: (id, payload) => apiRequest(`/workspaces/${id}`, { method: "PATCH", body: payload }),
  remove: (id) => apiRequest(`/workspaces/${id}`, { method: "DELETE" }),
  leave: (id) => apiRequest(`/workspaces/${id}/members/leave`, { method: "POST" }),

  listMembers: (id) => apiRequest(`/workspaces/${id}/members`),
  updateMemberRole: (id, memberId, role) =>
    apiRequest(`/workspaces/${id}/members/${memberId}`, { method: "PATCH", body: { role } }),
  removeMember: (id, memberId) =>
    apiRequest(`/workspaces/${id}/members/${memberId}`, { method: "DELETE" }),

  createInvite: (id, payload) =>
    apiRequest(`/workspaces/${id}/invitations`, { method: "POST", body: payload }),
  listInvites: (id) => apiRequest(`/workspaces/${id}/invitations`),
  revokeInvite: (id, inviteId) =>
    apiRequest(`/workspaces/${id}/invitations/${inviteId}`, { method: "DELETE" }),

  previewInvite: (token) => apiRequest(`/invitations/${token}`),
  acceptInvite: (token, payload = {}) =>
    apiRequest(`/invitations/${token}/accept`, { method: "POST", body: payload }),
};
