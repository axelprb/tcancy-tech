import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Prisma } from "../generated/prisma/client";
import { HttpError } from "../lib/errors";

export function notFound(_req: Request, _res: Response) {
  throw new HttpError(404, "NOT_FOUND", "Route not found");
}

// Express 5 forwards errors thrown in async handlers here, so routes need no try/catch.
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
  // A download that broke halfway: the status is already sent, so Express can only close the connection.
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: { code: "INVALID_UPLOAD", message: err.message } });
    return;
  }
  // express.json() rejects a malformed body with status 400 (or 413 when too large).
  if (err instanceof SyntaxError && "status" in err) {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "Request body is not valid JSON" } });
    return;
  }
  // Unique constraint, e.g. a second application to the same job.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    res.status(409).json({ error: { code: "CONFLICT", message: "Already exists" } });
    return;
  }
  // A row changed or disappeared between reading and writing, e.g. withdrawn while being reviewed.
  if (err instanceof Prisma.PrismaClientKnownRequestError && (err.code === "P2025" || err.code === "P2003")) {
    res.status(409).json({ error: { code: "CONFLICT", message: "This was just changed. Reload and try again" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong" } });
}
