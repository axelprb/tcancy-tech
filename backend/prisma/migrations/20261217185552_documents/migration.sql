-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('CV', 'VIDEO');

-- CreateTable
CREATE TABLE "documents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "DocumentType" NOT NULL,
    "name" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "documents_path_key" ON "documents"("path");

-- CreateIndex
CREATE INDEX "documents_userId_idx" ON "documents"("userId");

-- AlterTable: cvDocumentId becomes required below, once every old application has one.
ALTER TABLE "applications" ADD COLUMN "cvDocumentId" TEXT,
ADD COLUMN "videoDocumentId" TEXT;

-- Data: every CV uploaded with an application becomes a document of that applicant.
INSERT INTO "documents" ("id", "userId", "type", "name", "path", "createdAt")
SELECT gen_random_uuid()::text, a."applicantId", 'CV', 'CV for ' || j."title" || '.pdf', a."cvPath", a."createdAt"
FROM "applications" a
JOIN "jobs" j ON j."id" = a."jobId";

UPDATE "applications" a
SET "cvDocumentId" = d."id"
FROM "documents" d
WHERE d."path" = a."cvPath";

-- AlterTable
ALTER TABLE "applications" ALTER COLUMN "cvDocumentId" SET NOT NULL,
DROP COLUMN "cvPath";

-- CreateIndex
CREATE INDEX "applications_cvDocumentId_idx" ON "applications"("cvDocumentId");

-- CreateIndex
CREATE INDEX "applications_videoDocumentId_idx" ON "applications"("videoDocumentId");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_cvDocumentId_fkey" FOREIGN KEY ("cvDocumentId") REFERENCES "documents"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_videoDocumentId_fkey" FOREIGN KEY ("videoDocumentId") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
