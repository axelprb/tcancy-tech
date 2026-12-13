import { Router } from "express";
import { HttpError } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { toPublicUser } from "../lib/users";
import { requireAuth, requireRole } from "../middleware/auth";
import { removeFile, storedPath, uploadFile } from "../middleware/upload";

export const alumniRouter = Router();

// An alumni uploads proof (e.g. graduation certificate) and waits for an admin to verify it.
alumniRouter.post(
  "/proof",
  requireAuth,
  requireRole("ALUMNI"),
  uploadFile("file", "proofs", ["pdf", "png", "jpg"]),
  async (req, res) => {
    const file = req.file!;
    const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    if (me.alumniStatus === "VERIFIED") {
      removeFile(storedPath(file));
      throw new HttpError(409, "ALREADY_VERIFIED", "Your account is already verified");
    }

    // A new upload replaces the old proof and starts a fresh review.
    const user = await prisma.user.update({
      where: { id: me.id },
      data: { proofPath: storedPath(file), alumniStatus: "PENDING", rejectionReason: null },
    });
    removeFile(me.proofPath);
    res.status(201).json({ user: toPublicUser(user) });
  },
);
