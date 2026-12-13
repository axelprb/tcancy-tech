import type { Role } from "../generated/prisma/client";

// Adds req.user, set by requireAuth.
declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role };
    }
  }
}

export {};
