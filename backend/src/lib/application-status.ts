import type { ApplicationStatus } from "../generated/prisma/client";

// Which status may follow which. REJECTED is final.
const transitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ["REVIEWED", "ACCEPTED", "REJECTED"],
  REVIEWED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["REVIEWED", "REJECTED"],
  REJECTED: [],
};

export function canMove(from: ApplicationStatus, to: ApplicationStatus) {
  return transitions[from].includes(to);
}
