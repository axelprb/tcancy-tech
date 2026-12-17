// Every backend call goes through here. Same origin: Vite (dev) and nginx (prod) proxy /api to Express.
import { auth } from "../state/auth.svelte.ts";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

// Turns a 400 VALIDATION_ERROR into { fieldName: message } for showing under each input.
export function fieldErrors(e: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (e instanceof ApiError) for (const d of e.details ?? []) out[d.path] ??= d.message;
  return out;
}

type Options ={ method?: string; body?: unknown; form?: FormData };

async function send(path: string, opts: Options) {
  const headers: Record<string, string> = {};
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form; // browser sets the multipart boundary itself
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  return fetch(`/api${path}`, { method: opts.method ?? "GET", headers, body });
}

// Several requests can hit 401 at once; they must share ONE refresh,
// otherwise the second one reuses the rotated token and the backend revokes every session.
let refreshing: Promise<boolean> | null = null;

async function requestRefresh() {
  const res = await fetch("/api/auth/refresh", { method: "POST" });
  if (!res.ok) {
    auth.token = null;
    auth.user = null;
    return false;
  }
  const data = await res.json();
  auth.token = data.accessToken;
  auth.user = data.user;
  return true;
}

export function refreshSession(): Promise<boolean> {
  // Tabs share the cookie too, so the lock makes them refresh one at a time, each with the newest token.
  // Browsers only offer navigator.locks on https and localhost.
  refreshing ??= Promise.resolve(navigator.locks ? navigator.locks.request("refresh", requestRefresh) : requestRefresh()).finally(
    () => (refreshing = null),
  );
  return refreshing;
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  // SvelteKit runs page loads in parallel with the root layout's session restore: wait for it so the token is set.
  if (refreshing && path !== "/auth/refresh") await refreshing;
  let res = await send(path, opts);
  // Access token lasts 15 minutes: refresh once and retry. A 401 from login just means a wrong password.
  if (res.status === 401 && auth.token && path !== "/auth/login" && (await refreshSession())) {
    res = await send(path, opts);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.code ?? "UNKNOWN", e?.message ?? res.statusText, e?.details);
  }
  return data as T;
}

// Files (CV, proof) need the bearer header, so a plain <a href> won't work: fetch, then open the blob.
export async function openFile(path: string) {
  let res = await send(path, {});
  if (res.status === 401 && (await refreshSession())) res = await send(path, {});
  if (!res.ok) throw new ApiError(res.status, "DOWNLOAD_FAILED", "Could not open the file");
  const url = URL.createObjectURL(await res.blob());
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// For endpoints that answer { url }, a link that works for a few minutes without the bearer header.
export async function openLink(path: string) {
  window.open((await api<{ url: string }>(path)).url, "_blank");
}
