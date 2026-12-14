// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ProtectedRoute } from "../features/auth/ProtectedRoute.jsx";
import { AUTH_QUERY_KEY } from "../features/auth/useAuth.js";
import { authApi } from "../features/auth/authApi.js";
import { workspacesApi } from "../features/workspaces/workspacesApi.js";
import { DashboardPage } from "./DashboardPage.jsx";
import { JoinInvitePage } from "./JoinInvitePage.jsx";
import { LandingPage } from "./LandingPage.jsx";

const owner = { id: "owner", displayName: "Workspace Owner" };

function openPage(path, user) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(AUTH_QUERY_KEY, user);
  vi.spyOn(workspacesApi, "list").mockResolvedValue({ data: { workspaces: [] } });
  const router = createMemoryRouter([
    { path: "/", element: <LandingPage /> },
    { path: "/dashboard", element: <ProtectedRoute><DashboardPage /></ProtectedRoute> },
    { path: "/join/:inviteToken", element: <JoinInvitePage /> },
    { path: "/workspace/:workspaceId", element: <ProtectedRoute>Workspace opened</ProtectedRoute> },
    { path: "/login", element: <h1>Sign in</h1> },
  ], { initialEntries: [path] });
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("opens the homepage from the dashboard and keeps the user signed in", async () => {
  openPage("/dashboard", owner);
  fireEvent.click(screen.getByRole("link", { name: "CodeMate home" }));
  const [dashboard] = await screen.findAllByRole("link", { name: "Dashboard", exact: true });
  fireEvent.click(dashboard);
  expect(await screen.findByRole("link", { name: "CodeMate home" })).toBeTruthy();
});

it("returns to the homepage after sign out", async () => {
  vi.spyOn(authApi, "logout").mockResolvedValue(null);
  const router = openPage("/dashboard", owner);
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("heading", { name: "GREAT CODE IS A TEAM SPORT." })).toBeTruthy();
  expect(router.state.location.pathname).toBe("/");
});

it("accepts a guest invite and opens the protected workspace on the first attempt", async () => {
  vi.spyOn(workspacesApi, "previewInvite").mockResolvedValue({
    data: { invitation: { workspaceName: "Pairing Lab", role: "EDITOR", allowGuest: true } },
  });
  const accept = vi.spyOn(workspacesApi, "acceptInvite").mockResolvedValue({
    data: { workspaceId: "lab", user: { id: "guest", displayName: "Ada", isGuest: true } },
  });
  const router = openPage("/", null);
  fireEvent.change(screen.getByPlaceholderText("Paste invite link or token..."), {
    target: { value: "https://example.com/join/demo-invite" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Join Workspace" }));
  fireEvent.change(await screen.findByLabelText("Join as guest"), { target: { value: "Ada" } });
  fireEvent.click(screen.getByRole("button", { name: "Join as Guest" }));
  expect(await screen.findByText("Workspace opened")).toBeTruthy();
  expect(accept).toHaveBeenCalledExactlyOnceWith("demo-invite", { guestName: "Ada" });
  expect(router.state.location.pathname).toBe("/workspace/lab");
});
