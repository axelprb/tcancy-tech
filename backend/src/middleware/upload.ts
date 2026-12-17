import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { config } from "../config";
import { HttpError } from "../lib/errors";
import { saveFile } from "../lib/storage";

// The browser's Content-Type and the file name can both be faked, so the first bytes are checked too.
const FILE_KINDS = {
  pdf: { mime: "application/pdf", ext: ".pdf", magic: Buffer.from("%PDF-"), offset: 0 },
  png: { mime: "image/png", ext: ".png", magic: Buffer.from([0x89, 0x50, 0x4e, 0x47]), offset: 0 },
  jpg: { mime: "image/jpeg", ext: ".jpg", magic: Buffer.from([0xff, 0xd8, 0xff]), offset: 0 },
  // An MP4 starts with a 4-byte length, then "ftyp".
  mp4: { mime: "video/mp4", ext: ".mp4", magic: Buffer.from("ftyp"), offset: 4 },
  webm: { mime: "video/webm", ext: ".webm", magic: Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), offset: 0 },
} as const;

export type FileKind = keyof typeof FILE_KINDS;

function hasMagic(filePath: string, { magic, offset }: { magic: Buffer; offset: number }) {
  const fd = fs.openSync(filePath, "r");
  try {
    const buf = Buffer.alloc(magic.length);
    fs.readSync(fd, buf, 0, magic.length, offset);
    return buf.equals(magic);
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Accepts one file in `field`, stores it as <folder>/<random>.<ext>, and sets req.fileKey to that key.
 * 400 if missing or not one of `kinds`, 413 if larger than `maxMb`.
 * The stored name is random, so a user-chosen name never reaches the storage.
 */
export function uploadFile(field: string, folder: string, kinds: FileKind[], maxMb = 2) {
  const allowed = kinds.map((k) => FILE_KINDS[k]);
  const tempDir = path.join(config.uploadDir, "tmp");

  const handler = multer({
    defParamCharset: "utf8", // file names may contain non-English letters
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        fs.mkdirSync(tempDir, { recursive: true });
        cb(null, tempDir);
      },
      filename: (_req, file, cb) => {
        const kind = allowed.find((k) => k.mime === file.mimetype)!;
        cb(null, `${randomUUID()}${kind.ext}`);
      },
    }),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().replace(".jpeg", ".jpg");
      const ok = allowed.some((k) => k.mime === file.mimetype && k.ext === ext);
      if (ok) cb(null, true);
      else cb(new HttpError(400, "INVALID_FILE_TYPE", `Allowed file types: ${kinds.join(", ")}`));
    },
  }).single(field);

  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, (err?: unknown) => {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return next(new HttpError(413, "FILE_TOO_LARGE", `File is larger than ${maxMb} MB`));
      }
      if (err) return next(err);
      const file = req.file;
      if (!file) return next(new HttpError(400, "FILE_REQUIRED", `Attach a file in the "${field}" field`));

      const kind = allowed.find((k) => k.mime === file.mimetype)!;
      if (!hasMagic(file.path, kind)) {
        fs.rmSync(file.path, { force: true });
        return next(new HttpError(400, "INVALID_FILE_TYPE", "File content does not match its type"));
      }
      const key = `${folder}/${file.filename}`;
      saveFile(file.path, key, kind.mime).then(() => {
        req.fileKey = key;
        next();
      }, next);
    });
  };
}
