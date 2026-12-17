import { api } from "../api/client.ts";
import type { Document, DocumentType } from "../types/api.ts";

// Same limits as backend/src/routes/documents.ts. Checked here first, so nobody waits for an upload that will be refused.
export const documentRules: Record<DocumentType, { accept: string; types: string[]; formats: string; maxMb: number; max: number }> = {
  CV: { accept: "application/pdf", types: ["application/pdf"], formats: "PDF", maxMb: 2, max: 5 },
  VIDEO: { accept: "video/mp4,video/webm", types: ["video/mp4", "video/webm"], formats: "MP4 or WebM", maxMb: 20, max: 2 },
};

export async function uploadDocument(type: DocumentType, file: File): Promise<Document> {
  const { types, formats, maxMb } = documentRules[type];
  const name = type === "CV" ? "CV" : "Video";
  if (!types.includes(file.type)) throw new Error(`${name} must be ${formats}.`);
  if (file.size > maxMb * 1024 * 1024) throw new Error(`${name} must be ${maxMb} MB or smaller.`);
  const form = new FormData();
  form.set("file", file);
  return (await api<{ document: Document }>(`/me/documents/${type.toLowerCase()}`, { method: "POST", form })).document;
}
