import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { Prisma, type DocumentType } from "../generated/prisma/client";
import { audit } from "../lib/audit";
import { HttpError, parse } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { removeFile, sendFile, temporaryUrl } from "../lib/storage";
import { verifyFileToken } from "../lib/tokens";
import { requireAuth, requireRole } from "../middleware/auth";
import { uploadFile } from "../middleware/upload";

export const documentsRouter = Router();

const MAX_DOCUMENTS: Record<DocumentType, number> = { CV: 5, VIDEO: 2 };
const VIDEO_MAX_MB = 20;

const idParams = z.object({ id: z.string() });
const documentInclude = { _count: { select: { cvApplications: true } } } satisfies Prisma.DocumentInclude;

function toDocument(d: Prisma.DocumentGetPayload<{ include: typeof documentInclude }>) {
  // A CV that is part of an application cannot be deleted.
  return { id: d.id, type: d.type, name: d.name, createdAt: d.createdAt, inUse: d._count.cvApplications > 0 };
}

async function findOwnDocument(req: Request) {
  const { id } = parse(idParams, req.params);
  // Someone else's document gives the same 404 as a missing one.
  const document = await prisma.document.findFirst({ where: { id, userId: req.user!.id } });
  if (!document) throw new HttpError(404, "NOT_FOUND", "Document not found");
  return document;
}

// Runs after uploadFile() has checked and stored the file.
function createDocument(type: DocumentType) {
  return async (req: Request, res: Response) => {
    const path = req.fileKey!;
    const userId = req.user!.id;
    try {
      if ((await prisma.document.count({ where: { userId, type } })) >= MAX_DOCUMENTS[type]) {
        throw new HttpError(409, "DOCUMENT_LIMIT", `You can keep up to ${MAX_DOCUMENTS[type]} files here. Delete one first`);
      }
      const name = req.file!.originalname.slice(-150);
      const document = await prisma.document.create({ data: { userId, type, name, path }, include: documentInclude });
      await audit(req, "DOCUMENT_UPLOAD", { target: { type: "document", id: document.id }, details: { type } });
      res.status(201).json({ document: toDocument(document) });
    } catch (err) {
      // Nothing was saved, so the uploaded file must not stay behind.
      await removeFile(path);
      throw err;
    }
  };
}

documentsRouter.post(
  "/me/documents/cv",
  requireAuth,
  requireRole("APPLICANT"),
  uploadFile("file", "cvs", ["pdf"]),
  createDocument("CV"),
);

documentsRouter.post(
  "/me/documents/video",
  requireAuth,
  requireRole("APPLICANT"),
  uploadFile("file", "videos", ["mp4", "webm"], VIDEO_MAX_MB),
  createDocument("VIDEO"),
);

documentsRouter.get("/me/documents", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const documents = await prisma.document.findMany({
    where: { userId: req.user!.id },
    include: documentInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  res.json({ items: documents.map(toDocument) });
});

documentsRouter.get("/me/documents/:id/link", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const document = await findOwnDocument(req);
  res.json({ url: await temporaryUrl(document.path) });
});

documentsRouter.delete("/me/documents/:id", requireAuth, requireRole("APPLICANT"), async (req, res) => {
  const document = await findOwnDocument(req);
  try {
    await prisma.document.delete({ where: { id: document.id } });
  } catch (err) {
    // The foreign key from applications refuses it, so this also holds when someone applies at the same moment.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
      throw new HttpError(409, "DOCUMENT_IN_USE", "This CV is part of an application, so it cannot be deleted");
    }
    throw err;
  }
  await removeFile(document.path);
  await audit(req, "DOCUMENT_DELETE", { target: { type: "document", id: document.id }, details: { type: document.type } });
  res.json({ id: document.id, deleted: true });
});

// Where temporaryUrl() points when files are on the local disk. The signed token replaces the login.
documentsRouter.get("/files/:token", async (req, res) => {
  const key = verifyFileToken(req.params.token);
  if (!key) throw new HttpError(404, "NOT_FOUND", "This link has expired");
  await sendFile(res, key);
});
