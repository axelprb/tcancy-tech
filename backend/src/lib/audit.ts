import type { Request } from "express";
import type { Prisma, Role } from "../generated/prisma/client";
import { prisma } from "./prisma";

// Every action the log knows. The admin page filters by these.
export const AUDIT_ACTIONS = [
  "LOGIN",
  "LOGIN_FAILED",
  "REGISTER",
  "LOGOUT",
  "TOKEN_REUSED",
  "PASSWORD_CHANGE",
  "PASSWORD_RESET",
  "ALUMNI_DECISION",
  "USER_STATUS",
  "ACCOUNT_DELETE",
  "JOB_CREATE",
  "JOB_UPDATE",
  "JOB_DELETE",
  "APPLICATION_CREATE",
  "APPLICATION_WITHDRAW",
  "APPLICATION_STATUS",
  "FILE_VIEW",
  "DOCUMENT_UPLOAD",
  "DOCUMENT_DELETE",
  "TESTIMONIAL_MODERATE",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

type Options = {
  // Defaults to the logged-in user. Login and refresh pass it, because there is no req.user yet.
  actor?: { id: string; role: Role } | null;
  target?: { type: string; id: string };
  details?: Prisma.InputJsonObject;
};

// Called after an action succeeded. Like sendMail, a failure is only logged: the action itself already happened.
export async function audit(req: Request, action: AuditAction, { actor = req.user, target, details }: Options = {}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: actor?.id ?? null,
        actorRole: actor?.role ?? null,
        action,
        targetType: target?.type ?? null,
        targetId: target?.id ?? null,
        ip: req.ip ?? null,
        details,
      },
    });
  } catch (err) {
    console.error("Audit log failed", action, err);
  }
}
