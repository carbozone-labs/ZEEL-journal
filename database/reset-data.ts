/**
 * Deletes all volumes/issues/articles, submissions, users and editorial board
 * data. Settings, pages, FAQs, subjects and blogs are kept.
 *
 *   npm run db:reset-data                (preview only)
 *   ADMIN_EMAIL=.. ADMIN_PASSWORD=.. npm run db:reset-data -- --apply
 */
import bcrypt from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

// Order matters: child rows are deleted before the rows they point to.
const TABLES = [
  "inAppNotification", "emailLog", "auditLog", "doiDepositLog", "articleNotice",
  "articleVersion", "certificateRecord", "articleAuthor", "article", "issue", "volume",
  "reviewAssignment", "editorialDecision", "editorialNote", "submissionFile",
  "submissionPayment", "submissionAuthor", "submission", "paymentWebhookEvent",
  "editorialApplication", "editorialBoardMember", "contactInquiry",
  "authSession", "authAccount", "authVerification", "authUser", "authorUser", "user",
  "idSequence", "invoiceSequence", "certificateSequence",
] as const;

async function main() {
  const apply = process.argv.includes("--apply");
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}`);
  for (const t of TABLES) console.log(`  ${t}: ${await (prisma[t] as any).count()}`);

  if (!apply) {
    console.log("\nPREVIEW only, nothing deleted. Add --apply to delete.");
    return;
  }
  if (!email || !password || password.length < 8) {
    throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) first.");
  }
  const passwordHash = await bcrypt.hash(password, 10);

  // One transaction: either everything is cleared or nothing is.
  await prisma.$transaction(
    [
      ...TABLES.map((t) => (prisma[t] as any).deleteMany({})),
      prisma.journalSetting.updateMany({
        where: { key: "current_issue_label" },
        data: { value: "Call for Papers" },
      }),
      prisma.user.create({
        data: {
          fullName: "System Administrator",
          email,
          passwordHash,
          role: UserRole.SUPER_ADMIN,
          isActive: true,
        },
      }),
    ],
  );
  console.log(`\nDone. Data cleared. Only login left: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
