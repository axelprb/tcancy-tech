// Route guard for group +layout.ts loads. The backend still checks every request; this only keeps people off pages
// they can't use.
import { error, redirect } from "@sveltejs/kit";
import { auth } from "../state/auth.svelte.ts";
import type { Role } from "../types/api.ts";

// No roles means any logged-in user.
export function guard(url: URL, ...roles: Role[]) {
  if (!auth.user) redirect(307, `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  if (roles.length && !roles.includes(auth.user.role)) error(403, "This page is not available for your account type.");
}

// Where each role lands after logging in.
export const homeFor = (role: Role) => (role === "ADMIN" ? "/admin/alumni" : "/dashboard");
