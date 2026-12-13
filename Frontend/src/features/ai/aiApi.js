import { API_BASE_URL, ApiError, apiRequest } from "../../services/apiClient.js";

export const aiApi = {
  listConversations: (workspaceId) =>
    apiRequest(`/ai/conversations?workspaceId=${encodeURIComponent(workspaceId)}`),
  getConversation: (id) => apiRequest(`/ai/conversations/${id}`),
  deleteConversation: (id) => apiRequest(`/ai/conversations/${id}`, { method: "DELETE" }),
  resolveProposal: (proposalId, decision) =>
    apiRequest(`/ai/proposals/${proposalId}/resolve`, {
      method: "POST",
      body: { decision },
    }),
  complete: (payload, signal) =>
    apiRequest("/ai/complete", { method: "POST", body: payload, signal }),

  async stream({ payload, onDelta, onDone, onError, signal }) {
    const response = await fetch(`${API_BASE_URL}/ai/stream`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify(payload),
      signal,
    });

    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("text/event-stream")) {
      const data = contentType.includes("application/json")
        ? await response.json()
        : null;
      const err = data?.error || {};
      throw new ApiError(
        err.message || response.statusText || "AI request failed",
        response.status,
        err.code || "AI_ERROR"
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() || "";

      for (const rawEvent of events) {
        const lines = rawEvent.split("\n");
        let eventName = "message";
        let dataLine = "";
        for (const line of lines) {
          if (line.startsWith("event:")) eventName = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (eventName === "delta") onDelta?.(parsed.text);
        else if (eventName === "done") onDone?.(parsed);
        else if (eventName === "error") onError?.(parsed);
      }
    }
  },
};
