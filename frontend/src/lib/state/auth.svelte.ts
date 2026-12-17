// Who is logged in. Kept in memory only (never localStorage), so an XSS can't read a stored token.
// After a page reload the refresh cookie (httpOnly) restores the session via restoreSession().
import { api, refreshSession } from "../api/client.ts";
import type { Role, User } from "../types/api.ts";

export const auth = $state<{ user: User | null; token: string | null }>({ user: null, token: null });

let restored: Promise<boolean> | null = null;

// Called by the root +layout.ts on first load; later calls reuse the same result.
export function restoreSession() {
  restored ??= refreshSession();
  return restored;
}

export async function login(email: string, password: string) {
  const data = await api<{ accessToken: string; user: User }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  auth.token = data.accessToken;
  auth.user = data.user;
}

export async function register(body: { email: string; name: string; password: string; role: Role }) {
  await api("/auth/register", { method: "POST", body });
  await login(body.email, body.password);
}

// The backend ends every session and starts a new one here, so this tab needs the new token.
export async function changePassword(currentPassword: string, newPassword: string) {
  const data = await api<{ accessToken: string; user: User }>("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
  auth.token = data.accessToken;
  auth.user = data.user;
}

export async function logout() {
  await api("/auth/logout", { method: "POST" }).catch(() => {});
  auth.token = null;
  auth.user = null;
}
