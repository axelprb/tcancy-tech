import { HttpError } from "./errors";
import { prisma } from "./prisma";

// Removes duplicates and rejects unknown skill ids with a clear 400 instead of a foreign-key error.
export async function checkSkills(skillIds: number[]) {
  const unique = [...new Set(skillIds)];
  const found = await prisma.skill.count({ where: { id: { in: unique } } });
  if (found !== unique.length) {
    throw new HttpError(400, "VALIDATION_ERROR", "Invalid input", [{ path: "skillIds", message: "Unknown skill id" }]);
  }
  return unique;
}
