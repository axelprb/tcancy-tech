import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

// Prisma 7 talks to Postgres through a driver adapter (node-postgres under the hood).
const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

// One shared client for the whole app, so there is a single connection pool.
export const prisma = new PrismaClient({ adapter });
