import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const current = process.env.CURRENT_EMAIL?.trim().toLowerCase();
  const email = process.env.NEW_EMAIL?.trim().toLowerCase();
  const password = process.env.NEW_PASSWORD ?? "";
  console.log("Database:", new URL(process.env.DATABASE_URL!).host);
  if (!current || !email?.includes("@") || password.length < 10) {
    throw new Error("Sahi email do aur password kam se kam 10 characters ka rakho.");
  }
  const user = await prisma.user.findUnique({ where: { email: current } });
  if (!user) {
    const all = await prisma.user.findMany({ select: { email: true, role: true } });
    console.table(all);
    throw new Error("Current email nahi mila. Upar ki list dekho.");
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { email, passwordHash: await bcrypt.hash(password, 10) },
  });
  await prisma.authSession.deleteMany({ where: { userId: user.id } });
  console.log("Done. Naya admin email:", email);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
