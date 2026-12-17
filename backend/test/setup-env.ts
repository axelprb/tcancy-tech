import "dotenv/config";
import os from "node:os";
import path from "node:path";

// Runs before every test file, before src/ is imported: point Prisma at the test database.
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || testUrl === process.env.DATABASE_URL) {
  throw new Error("Set TEST_DATABASE_URL to a separate database; tests wipe its tables");
}
process.env.DATABASE_URL = testUrl;

// Uploaded files go to a throwaway folder, and emails are kept in memory instead of hitting Mailpit.
process.env.UPLOAD_DIR = path.join(os.tmpdir(), "tcancy-test-uploads");
delete process.env.SMTP_HOST;
// Tests never touch a real bucket.
for (const name of ["R2_ENDPOINT", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) delete process.env[name];
