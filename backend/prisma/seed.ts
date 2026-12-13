import "dotenv/config";
import argon2 from "argon2";
import { prisma } from "../src/lib/prisma";

const SKILLS = [
  "JavaScript", "TypeScript", "Python", "Java", "Go", "PHP", "Kotlin", "Swift",
  "React", "Vue", "Svelte", "Node.js", "Express", "Laravel", "Spring Boot", "Flutter",
  "PostgreSQL", "MySQL", "MongoDB", "Docker", "Kubernetes", "AWS", "Git",
  "Figma", "Machine Learning", "Data Analysis",
];

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding");
  }

  // upsert keeps the seed re-runnable: existing rows are left as they are.
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "Administrator", role: "ADMIN", passwordHash: await argon2.hash(password) },
  });

  await prisma.skill.createMany({
    data: SKILLS.map((name) => ({ name })),
    skipDuplicates: true,
  });

  console.log(`Seeded admin ${email} and ${SKILLS.length} skills`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
