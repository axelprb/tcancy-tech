import type { Role } from "../generated/prisma/client";

// Adds req.user, set by requireAuth, and req.fileKey, set by uploadFile.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role };
      fileKey?: string;
    }
  }
}

export {};
