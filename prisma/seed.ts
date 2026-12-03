import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/modules/auth/password";

const prisma = new PrismaClient();

const DEFAULT_TASK_STATUSES = [
  { slug: "REGISTERED", name: "ثبت‌شده", color: "#64748b", sortOrder: 1, isCompleted: false },
  { slug: "PENDING", name: "در انتظار انجام", color: "#f59e0b", sortOrder: 2, isCompleted: false },
  { slug: "IN_PROGRESS", name: "در حال انجام", color: "#2563eb", sortOrder: 3, isCompleted: false },
  { slug: "PAUSED", name: "متوقف‌شده", color: "#ef4444", sortOrder: 4, isCompleted: false },
  { slug: "DONE", name: "انجام‌شده", color: "#10b981", sortOrder: 5, isCompleted: true },
  { slug: "CANCELLED", name: "لغوشده", color: "#71717a", sortOrder: 6, isCompleted: true },
];

async function main() {
  const username = process.env.ADMIN_DEFAULT_USERNAME || "admin";
  const password = process.env.ADMIN_DEFAULT_PASSWORD || "ChangeMe123!";

  await prisma.adminUser.upsert({
    where: { username },
    update: {},
    create: {
      username,
      passwordHash: hashPassword(password),
      fullName: "مدیر عملیات",
      role: "ADMIN",
    },
  });

  for (const status of DEFAULT_TASK_STATUSES) {
    await prisma.taskStatus.upsert({
      where: { slug: status.slug },
      update: {
        name: status.name,
        color: status.color,
        sortOrder: status.sortOrder,
        isCompleted: status.isCompleted,
      },
      create: status,
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (err) => {
    console.error("Seed error:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
