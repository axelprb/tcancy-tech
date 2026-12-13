import { restoreSession } from "#lib/state/auth.svelte.ts";

export const ssr = false;

// Runs before the first page renders, so guards and the navbar already know who is logged in.
export async function load() {
  await restoreSession();
}
