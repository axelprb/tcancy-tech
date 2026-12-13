import type { NextFunction, Request, Response } from "express";
import type { Role } from "../generated/prisma/client";
import { HttpError } from "../lib/errors";
import { verifyAccessToken } from "../lib/tokens";

// 401 when there is no valid "Authorization: Bearer <token>" header.
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  const claims = token ? verifyAccessToken(token) : null;
  if (!claims) throw new HttpError(401, "UNAUTHORIZED", "Login required");
  req.user = { id: claims.sub, role: claims.role };
  next();
}

// 403 when logged in but with the wrong role. Use after requireAuth.
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, "FORBIDDEN", "You are not allowed to do this");
    }
    next();
  };
}
