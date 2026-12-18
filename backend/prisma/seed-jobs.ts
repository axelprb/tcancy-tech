// Demo openings: a verified demo alumni account and about 20 jobs with skills.
// Run once per database: `pnpm db:seed-jobs <owner email>`. Re-running skips jobs that already exist.
// The account gets a random password nobody knows; use "Forgot password" with that email to log in as it.
// The companies are made up, so no real company appears to be hiring.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import type { JobType, WorkMode } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";

type Demo = [title: string, company: string, type: JobType, mode: WorkMode, location: string | null, skills: string[], days: number | null, about: string];

const JOBS: Demo[] = [
  ["Frontend Engineer Intern", "Lumbung Digital", "INTERNSHIP", "HYBRID", "Surabaya", ["JavaScript", "TypeScript", "React"], 30, "Build screens for our farm supply app with the product team."],
  ["Backend Engineer", "Kirana Pay", "FULL_TIME", "ONSITE", "Jakarta", ["Go", "PostgreSQL", "Docker"], 45, "Design and run the services behind our payment links."],
  ["Mobile Developer", "Sapa Kota", "FULL_TIME", "HYBRID", "Surabaya", ["Flutter", "Git"], 40, "Ship our citizen report app on Android and iOS."],
  ["Data Analyst Intern", "Rantai Logistik", "INTERNSHIP", "ONSITE", "Gresik", ["Python", "Data Analysis", "MySQL"], 21, "Turn delivery data into weekly reports for the operations team."],
  ["DevOps Engineer", "Awan Nusantara", "FULL_TIME", "REMOTE", null, ["Docker", "Kubernetes", "AWS"], 60, "Keep our clusters healthy and our deploys boring."],
  ["UI/UX Designer", "Teras Studio", "CONTRACT", "REMOTE", null, ["Figma"], 25, "Design flows for two client apps over a three month contract."],
  ["Machine Learning Engineer", "Mata Tani", "FULL_TIME", "HYBRID", "Malang", ["Python", "Machine Learning"], 50, "Train and serve models that spot crop disease from photos."],
  ["Laravel Developer", "Dagang Rapi", "FULL_TIME", "ONSITE", "Sidoarjo", ["PHP", "Laravel", "MySQL"], 30, "Grow the order system used by our 300 partner shops."],
  ["Fullstack Developer Intern", "Kelas Kita", "INTERNSHIP", "REMOTE", null, ["Svelte", "Node.js", "PostgreSQL"], 28, "Work on our online course platform, from database to UI."],
  ["Android Developer", "Jalan Pintas", "FULL_TIME", "ONSITE", "Bandung", ["Kotlin", "Git"], null, "Build the driver app for our same-day delivery service."],
  ["iOS Developer", "Jalan Pintas", "FULL_TIME", "ONSITE", "Bandung", ["Swift", "Git"], null, "Build the customer app for our same-day delivery service."],
  ["Java Backend Engineer", "Bank Sentosa Digital", "FULL_TIME", "HYBRID", "Jakarta", ["Java", "Spring Boot", "PostgreSQL"], 35, "Maintain the account services behind our mobile bank."],
  ["Part-time Web Developer", "Kopi Senja Roastery", "PART_TIME", "REMOTE", null, ["JavaScript", "Vue"], 20, "Keep our online shop fast and add small features each month."],
  ["Cloud Engineer Intern", "Awan Nusantara", "INTERNSHIP", "REMOTE", null, ["AWS", "Docker", "Git"], 30, "Automate test environments with the platform team."],
  ["Data Engineer", "Rantai Logistik", "FULL_TIME", "HYBRID", "Surabaya", ["Python", "PostgreSQL", "Docker"], 45, "Build the pipelines that feed our tracking dashboards."],
  ["QA Engineer", "Kirana Pay", "FULL_TIME", "ONSITE", "Jakarta", ["JavaScript", "Git"], 30, "Write automated tests for web and API releases."],
  ["React Native Developer", "Sehat Bersama", "CONTRACT", "REMOTE", null, ["React", "TypeScript"], 25, "Finish the patient booking app over a six month contract."],
  ["Product Designer Intern", "Kelas Kita", "INTERNSHIP", "HYBRID", "Surabaya", ["Figma"], 21, "Research with teachers and design new course pages."],
  ["Node.js Developer", "Sapa Kota", "FULL_TIME", "HYBRID", "Surabaya", ["Node.js", "Express", "MongoDB"], 40, "Build the APIs behind our citizen report app."],
  ["Research Assistant, Computer Vision", "Lab Visi Cerdas", "PART_TIME", "ONSITE", "Surabaya", ["Python", "Machine Learning"], 30, "Label data and run experiments for a traffic camera project."],
];

const daysFromNow = (days: number) => new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + days));

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email?.includes("@")) throw new Error("Usage: pnpm db:seed-jobs <owner email>");

  const owner = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "TCancy Demo Alumni",
      role: "ALUMNI",
      alumniStatus: "VERIFIED",
      passwordHash: await argon2.hash(randomBytes(32).toString("hex")),
    },
  });
  if (owner.role !== "ALUMNI" || owner.alumniStatus !== "VERIFIED") {
    throw new Error(`${email} already exists and is not a verified alumni`);
  }

  const skills = new Map((await prisma.skill.findMany()).map((s) => [s.name, s.id]));
  let created = 0;
  for (const [title, company, type, workMode, location, names, days, about] of JOBS) {
    if (await prisma.job.findFirst({ where: { ownerId: owner.id, title, company } })) continue;
    await prisma.job.create({
      data: {
        ownerId: owner.id,
        title,
        company,
        type,
        workMode,
        location,
        description: `${about}\n\nYou will work with a small team, get a mentor from day one, and review your progress with your lead every two weeks.`,
        requirements: `Experience with ${names.join(", ")}.\nStudents and recent graduates of HMTC ITS are welcome.`,
        deadline: days === null ? null : daysFromNow(days),
        skills: { create: names.filter((n) => skills.has(n)).map((n) => ({ skillId: skills.get(n)! })) },
      },
    });
    created++;
  }
  console.log(`Owner ${email}: ${created} jobs created, ${JOBS.length - created} already there`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
