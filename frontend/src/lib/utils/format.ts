import type { ApplicationStatus, JobType, WorkMode } from "../types/api.ts";

export const jobTypeLabel: Record<JobType, string> = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  INTERNSHIP: "Internship",
  CONTRACT: "Contract",
};

export const workModeLabel: Record<WorkMode, string> = { ONSITE: "On-site", REMOTE: "Remote", HYBRID: "Hybrid" };

export const applicationStatusLabel: Record<ApplicationStatus, string> = {
  SUBMITTED: "Submitted",
  REVIEWED: "Reviewed",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};

// "3 days ago" style, for job cards.
export function timeAgo(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// Two-letter avatar for a company name.
export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

export const applicationStatusTone = {
  SUBMITTED: "brand",
  REVIEWED: "amber",
  ACCEPTED: "green",
  REJECTED: "red",
} as const;

export const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const dateTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

// Same rules as backend/src/lib/application-status.ts, so the form only offers what the API accepts.
export const nextStatuses: Record<ApplicationStatus, ApplicationStatus[]> = {
  SUBMITTED: ["REVIEWED", "ACCEPTED", "REJECTED"],
  REVIEWED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["REVIEWED", "REJECTED"],
  REJECTED: [],
};
