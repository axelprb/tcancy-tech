import { api } from "#lib/api/client.ts";
import type { Document } from "#lib/types/api.ts";

export async function load({ parent, depends }) {
  depends("app:documents");
  await parent();
  return { documents: (await api<{ items: Document[] }>("/me/documents")).items };
}
