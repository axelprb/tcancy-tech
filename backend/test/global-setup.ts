import "dotenv/config";
import { execSync } from "node:child_process";

// Runs once before all tests: create the test database if needed and apply every migration.
export default function globalSetup() {
  execSync("pnpm exec prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
    stdio: "inherit",
  });
}
