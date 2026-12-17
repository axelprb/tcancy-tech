import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "../config";
import type { Role } from "../generated/prisma/client";

export type AccessClaims = { sub: string; role: Role };

export function signAccessToken(user: { id: string; role: Role }): string {
  return jwt.sign({ role: user.role }, config.jwtSecret, {
    subject: user.id,
    expiresIn: config.accessTokenTtl,
    algorithm: "HS256",
  });
}

// Returns null for anything invalid: bad signature, expired, malformed.
export function verifyAccessToken(token: string): AccessClaims | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) return null;
    return { sub: payload.sub, role: payload.role as Role };
  } catch {
    return null;
  }
}

// Refresh and password reset tokens are random strings, not JWTs: they are checked against the database anyway.
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

// Only the hash is stored, so a leaked database cannot be used to log in.
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Access to one stored file for a few minutes. It has no subject, so it can never pass as an access token.
export function signFileToken(key: string): string {
  return jwt.sign({ file: key }, config.jwtSecret, { expiresIn: config.fileLinkSeconds, algorithm: "HS256" });
}

export function verifyFileToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    return typeof payload !== "string" && typeof payload.file === "string" ? payload.file : null;
  } catch {
    return null;
  }
}
