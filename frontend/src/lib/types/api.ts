// Mirrors the backend responses (see docs/api.md).
export type Role = "APPLICANT" | "ALUMNI" | "ADMIN";
export type AlumniStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type JobType = "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "CONTRACT";
export type WorkMode = "ONSITE" | "REMOTE" | "HYBRID";
export type ApplicationStatus = "SUBMITTED" | "REVIEWED" | "ACCEPTED" | "REJECTED";
export type UserStatus = "ACTIVE" | "SUSPENDED";

export type User = {
  id: string;
  email: string;
  name: string;
  role: Role;
  alumniStatus: AlumniStatus | null;
  rejectionReason: string | null;
  status: UserStatus;
  createdAt: string;
};

export type Skill = { id: number; name: string };

export type Job = {
  id: string;
  title: string;
  company: string;
  type: JobType;
  workMode: WorkMode;
  location: string | null;
  description: string;
  requirements: string | null;
  deadline: string | null;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  updatedAt: string;
  owner: { id: string; name: string };
  skills: Skill[];
};

export type Paginated<T> = { items: T[]; page: number; limit: number; total: number; totalPages: number };

export type MyJob = Job & { applicationCount: number };

export type Application = {
  id: string;
  status: ApplicationStatus;
  coverNote: string | null;
  hasVideo: boolean;
  createdAt: string;
  updatedAt: string;
  job: { id: string; title: string; company: string; status: "OPEN" | "CLOSED" };
  applicant: { id: string; name: string; email: string; classYear: number | null; phone: string | null; skills: Skill[] };
};

export type ApplicationDetail = Application & {
  history: { id: string; fromStatus: ApplicationStatus; toStatus: ApplicationStatus; note: string | null; createdAt: string }[];
};

export type AlumniEntry = User & { hasProof: boolean; classYear: number | null; company: string | null };

export type Profile = {
  name: string;
  classYear: number | null;
  phone: string | null;
  company: string | null;
  preferredType: JobType | null;
  preferredLocation: string | null;
  skills: Skill[];
};

export type MatchedJob = Job & { matchedSkills: Skill[] };

export type AlumniStats = {
  jobs: Record<Job["status"], number>;
  applications: Record<ApplicationStatus, number>;
  newApplications: number;
};

export type DocumentType = "CV" | "VIDEO";
export type Document = { id: string; type: DocumentType; name: string; createdAt: string; inUse: boolean };

export type AuditLog = {
  id: string;
  action: string;
  actor: { id: string; name: string; email: string } | null;
  actorRole: Role | null;
  targetType: string | null;
  targetId: string | null;
  ip: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export type AdminOverview = {
  users: { byRole: Record<Role, number>; suspended: number };
  jobs: Record<Job["status"], number>;
  applications: Record<ApplicationStatus, number>;
  pendingAlumni: number;
  pendingTestimonials: number;
};

export type TestimonialStatus = "PENDING" | "APPROVED" | "HIDDEN";

export type Testimonial = {
  id: string;
  content: string;
  showName: boolean;
  status: TestimonialStatus;
  createdAt: string;
  author: string;
  applicationId: string;
  job: { title: string; company: string };
};

export type PublicTestimonial = { id: string; content: string; name: string | null; company: string | null; createdAt: string };
