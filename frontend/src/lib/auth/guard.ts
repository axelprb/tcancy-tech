// Route guard for group +layout.ts loads. The backend still checks every request; this only keeps people off pages
// they can't use.
import { error, redirect } from "@sveltejs/kit";
import { auth } from "../state/auth.svelte.ts";
import type { Role } from "../types/api.ts";

export function guard(url: URL, role: Role) {
  if (!auth.user) redirect(307, `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  if (auth.user.role !== role) error(403, "This page is not available for your account type.");
}
