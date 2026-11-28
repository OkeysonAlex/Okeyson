import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/server/db";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env before seeding");
  }
  if (password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters");

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (!existing) {
    await prisma.admin.create({
      data: { name: "Administrator", email, passwordHash: await bcrypt.hash(password, 10) },
    });
    console.log(`Created admin ${email}`);
  } else {
    console.log(`Admin ${email} already exists, leaving it unchanged`);
  }

  const defaults: Record<string, string> = {
    currentTerm: "2026/2027 First Term",
    currency: "₦",
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  if (process.env.SEED_DEMO === "1") {
    await prisma.schoolClass.upsert({
      where: { name: "Primary 1" },
      update: {},
      create: { name: "Primary 1", feePerTerm: 50000 },
    });
    await prisma.itemType.upsert({ where: { name: "Uniform" }, update: {}, create: { name: "Uniform" } });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
