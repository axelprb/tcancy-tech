import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { config } from "../config";
import { HttpError } from "../lib/errors";

// The browser's Content-Type and the file name can both be faked, so the first bytes are checked too.
const FILE_KINDS = {
  pdf: { mime: "application/pdf", ext: ".pdf", magic: Buffer.from("%PDF-") },
  png: { mime: "image/png", ext: ".png", magic: Buffer.from([0x89, 0x50, 0x4e, 0x47]) },
  jpg: { mime: "image/jpeg", ext: ".jpg", magic: Buffer.from([0xff, 0xd8, 0xff]) },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

function readStart(filePath: string, length: number): Buffer {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(length);
    const read = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, read);
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Accepts one file in `field`, stores it as uploads/<folder>/<random>.<ext>, and sets req.file.
 * 400 if missing or not one of `kinds`, 413 if larger than the limit (via the error handler).
 * The stored name is random, so a user-chosen name never reaches the disk.
 */
export function uploadFile(field: string, folder: string, kinds: FileKind[]) {
  const allowed = kinds.map((k) => FILE_KINDS[k]);
  const dir = path.join(config.uploadDir, folder);

  const handler = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (_req, file, cb) => {
        const kind = allowed.find((k) => k.mime === file.mimetype)!;
        cb(null, `${randomUUID()}${kind.ext}`);
      },
    }),
    limits: { fileSize: config.maxUploadBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(".jpeg", ".jpg");
      const ok = allowed.some((k) => k.mime === file.mimetype && k.ext === ext);
      if (ok) cb(null, true);
      else cb(new HttpError(400, "INVALID_FILE_TYPE", `Allowed file types: ${kinds.join(", ")}`));
    },
  }).single(field);

  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (err?: unknown) => {
      if (err) return next(err);
      if (!req.file) return next(new HttpError(400, "FILE_REQUIRED", `Attach a file in the "${field}" field`));

      const kind = allowed.find((k) => k.mime === req.file!.mimetype)!;
      if (!readStart(req.file.path, kind.magic.length).equals(kind.magic)) {
        fs.rmSync(req.file.path, { force: true });
        return next(new HttpError(400, "INVALID_FILE_TYPE", "File content does not match its type"));
      }
      next();
    });
  };
}

// The path stored in the database, relative to the upload folder, e.g. "proofs/3f2a….pdf".
export function storedPath(file: Express.Multer.File): string {
  return path.relative(config.uploadDir, file.path);
}

export function absolutePath(stored: string): string {
  return path.join(config.uploadDir, stored);
}

export function removeFile(stored: string | null | undefined) {
  if (stored) fs.rmSync(absolutePath(stored), { force: true });
}
