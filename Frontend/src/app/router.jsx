import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { ProtectedRoute } from "../features/auth/ProtectedRoute.jsx";
import { RouteFallback } from "../components/feedback/RouteFallback.jsx";
import { LandingPage } from "../pages/LandingPage.jsx";
import { LoginPage } from "../pages/LoginPage.jsx";
import { RegisterPage } from "../pages/RegisterPage.jsx";

const DashboardPage = lazy(() =>
  import("../pages/DashboardPage.jsx").then((m) => ({ default: m.DashboardPage }))
);
const JoinInvitePage = lazy(() =>
  import("../pages/JoinInvitePage.jsx").then((m) => ({ default: m.JoinInvitePage }))
);
const SettingsPage = lazy(() =>
  import("../pages/SettingsPage.jsx").then((m) => ({ default: m.SettingsPage }))
);
const WorkspacePage = lazy(() =>
  import("../pages/WorkspacePage.jsx").then((m) => ({ default: m.WorkspacePage }))
);

const withSuspense = (el) => <Suspense fallback={<RouteFallback />}>{el}</Suspense>;

export const router = createBrowserRouter([
  { path: "/", element: <LandingPage /> },
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/join/:inviteToken", element: withSuspense(<JoinInvitePage />) },
  {
    path: "/dashboard",
    element: <ProtectedRoute>{withSuspense(<DashboardPage />)}</ProtectedRoute>,
  },
  {
    path: "/settings",
    element: <ProtectedRoute>{withSuspense(<SettingsPage />)}</ProtectedRoute>,
  },
  {
    path: "/workspace/:workspaceId",
    element: <ProtectedRoute>{withSuspense(<WorkspacePage />)}</ProtectedRoute>,
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
