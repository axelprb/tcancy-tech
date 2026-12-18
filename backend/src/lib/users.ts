import type { User } from "../generated/prisma/client";

// The shape of a user that may leave the server: never the password hash or file paths.
export function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    alumniStatus: user.alumniStatus,
    rejectionReason: user.rejectionReason,
    status: user.status,
    createdAt: user.createdAt,
  };
}
