# TCancy

Name: Christian Mikaxelo \
Student ID: 5025241178 \
Course: PBKK A \
Source Code: https://github.com/axelprb/tcancy-tech.git \
Live site: https://tcancy.tech

## Project Idea

TCancy is a job board for students and alumni of HMTC ITS. Job information from alumni is usually spread across group chats, so it is hard to find and hard to track. In TCancy, alumni verified by an admin post jobs, applicants apply with a CV, and every status change is sent by email.

There are three roles:

- **Applicant:** searches for jobs, applies, and follows the status of each application.
- **Alumni:** posts jobs and reviews applicants after being verified.
- **Admin:** verifies alumni, manages users, and moderates testimonials.

## Tech Stack

| Part | Technology |
|---|---|
| Backend | Express 5, TypeScript, Prisma 7, zod |
| Database | PostgreSQL 16 |
| Frontend | SvelteKit, Svelte 5, Tailwind CSS, shadcn-svelte |
| Testing | Jest, Supertest |
| Deployment | Docker, GitHub Actions, Caddy |

## Features

1. As a user, I want to register, log in, reset my password, and change my password.
2. As an alumni, I want to upload proof to verify my alumni status.
3. As an admin, I want to approve or reject alumni verification.
4. As a verified alumni, I want to create, edit, close, and delete jobs.
5. As an applicant, I want to search and filter jobs with pagination.
6. As an applicant, I want to fill in my profile and get job recommendations based on my skills.
7. As an applicant, I want to manage my CVs and videos and use them to apply.
8. As an alumni, I want to review applicants and update their status with a note.
9. As an applicant, I want to see the status history and withdraw an application.
10. As an accepted applicant, I want to write a testimonial, which an admin moderates.
11. As an admin, I want to suspend users and see the audit log and statistics.
12. As a user, I want to delete my own account.

## How the Core Requirements Are Met

| Requirement | Implementation |
|---|---|
| Authentication | Passwords are hashed with `argon2`. The JWT access token lasts 15 minutes, and the refresh token lasts 7 days and is replaced on every refresh. |
| Authorization | `requireAuth` returns 401 and `requireRole` returns 403. Changing another alumni's job also returns 403. |
| CRUD | Jobs can be created, read, updated, and deleted through REST endpoints. |
| File upload | Proof can be PDF, PNG, or JPG, and CVs must be PDF, up to 2 MB. Videos are MP4 or WebM up to 20 MB. The server checks the type, the size, and the first bytes of the file. |
| Search and filter | Jobs are searched by keyword and filtered by type, work mode, location, skills, and status, with pagination. |
| Email | Sent for alumni decisions, new applications, status changes, password resets, and account suspension. |

Files are stored in the local `uploads` folder of the server. If the `R2_*` variables are set, they go to a private Cloudflare R2 bucket instead.

## Database Schema

The models are defined in `backend/prisma/schema.prisma`.

| Table | Contents | Relations |
|---|---|---|
| `users` | Email, name, password hash, role, alumni status, account status | Parent of most tables |
| `profiles` | Class year, phone, company, job preferences | One per user |
| `skills` | Skill names | Many to many with users and jobs |
| `user_skills` | Skills of a user | Joins `users` and `skills` |
| `job_skills` | Skills needed for a job | Joins `jobs` and `skills` |
| `jobs` | Title, company, type, work mode, deadline, status | Belongs to one alumni |
| `documents` | CV and video files | Belongs to one applicant |
| `applications` | Cover note, status | Belongs to one job and one applicant, uses one CV and an optional video |
| `application_status_history` | Old status, new status, note | Belongs to one application |
| `testimonials` | Content, moderation status | One per application, written by its applicant |
| `audit_logs` | Action, target, IP address, time | Belongs to one user, kept after the account is deleted |
| `refresh_tokens` | Token hash, expiry, revoked time | Belongs to one user |
| `password_reset_tokens` | Token hash, expiry | Belongs to one user |

Important rules are enforced by the database:

- `@@unique([jobId, applicantId])` allows only one application per applicant for each job.
- `onDelete: NoAction` on the CV relation prevents deleting a CV that is used in an application.
- `onDelete: Cascade` removes the jobs, documents, and applications of a deleted user.

## Project Structure

| Folder | Contents |
|---|---|
| `backend/src/routes` | Endpoints, one file per feature |
| `backend/src/middleware` | Authentication, file upload, rate limit, error handler |
| `backend/src/lib` | Shared logic such as tokens, storage, email, and job matching |
| `backend/prisma` | Schema, migrations, and seed |
| `backend/test` | End-to-end tests |
| `frontend/src/routes` | Pages, grouped by role |
| `frontend/src/lib` | Components, API client, and types |

## Running the Project

Node.js, pnpm, and Docker are required. Start PostgreSQL and Mailpit from the project root:

```sh
docker compose up -d
```

Then start the backend. Fill in `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env` before running the migration and seed.

```sh
cd backend
pnpm install
cp .env.example .env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Start the frontend in another terminal:

```sh
cd frontend
pnpm install
pnpm dev
```

The site runs on `http://localhost:5173`, and emails can be read in Mailpit on `http://localhost:8025`.

## Testing

The end-to-end tests send real HTTP requests with Supertest and use a separate database from `TEST_DATABASE_URL`. `@nestjs/testing` is not used because the backend is built with Express.

```sh
cd backend
pnpm test:cov
```

All 197 tests in 12 suites pass, with about 97% statement coverage.
