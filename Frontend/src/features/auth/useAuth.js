import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi } from "./authApi.js";
import { disconnectSocketClient } from "../../services/socketClient.js";

export const AUTH_QUERY_KEY = ["auth", "me"];

export async function setAuthUser(queryClient, user) {
  await queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEY, exact: true });
  const previousUser = queryClient.getQueryData(AUTH_QUERY_KEY);
  if (previousUser?.id !== user?.id) disconnectSocketClient();
  queryClient.setQueryData(AUTH_QUERY_KEY, user);
}

export function useAuth() {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      try {
        const res = await authApi.me();
        return res.data.user;
      } catch (err) {
        if (err.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (res) => setAuthUser(queryClient, res.data.user),
  });

  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (res) => setAuthUser(queryClient, res.data.user),
  });

  const logoutMutation = useMutation({
    mutationFn: authApi.logout,
    onSuccess: async (_response, onSignedOut) => {
      // Leave the protected route before publishing the signed-out state.
      onSignedOut?.();
      await setAuthUser(queryClient, null);
      queryClient.removeQueries({ queryKey: ["workspaces"] });
    },
  });

  return {
    user: data ?? null,
    isLoading,
    error,
    login: loginMutation.mutateAsync,
    register: registerMutation.mutateAsync,
    logout: logoutMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
  };
}
