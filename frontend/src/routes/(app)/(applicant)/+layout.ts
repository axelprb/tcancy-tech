import { guard } from "#lib/auth/guard.ts";

export async function load({ parent, url }) {
  await parent(); // the root layout restores the session first
  guard(url, "APPLICANT");
}
