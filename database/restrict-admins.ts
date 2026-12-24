/**
 * Restrict admin-panel access to exactly three people:
 *   1. admin@journal.org            (System Administrator)
 *   2. editor@bjddjournal.org       (Dr. Laxman K Gouda)
 *   3. Dr. Sanket Lodha             (created/updated via --sanket-email)
 * Every OTHER staff account is deactivated (cannot log in; review history is
 * preserved) or, with --delete, removed from the database where possible.
 *
 * DRY RUN by default. Nothing changes until you pass --apply.
 *
 *   npm run db:admins                                   # preview
 *   npm run db:admins -- --sanket-email=you@x.org --sanket-password=Str0ngPass! --apply
 *   npm run db:admins -- --apply --delete               # hard-delete where no history exists
 */
import bcrypt from "bcryptjs";
import { PrismaClient, UserRole } from "@prisma/client";

const prisma = new PrismaClient();

const ALWAYS_KEEP = ["admin@journal.org", "editor@bjddjournal.org"];

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}
const flag = (name: string) => process.argv.includes(`--${name}`);

async function main() {
  const apply = flag("apply");
  const hardDelete = flag("delete");
  const sanketEmail = arg("sanket-email")?.toLowerCase();
  const sanketPassword = arg("sanket-password");
  const sanketRole = (arg("sanket-role") || "EDITOR_IN_CHIEF") as UserRole;

  if (!apply) console.log("DRY RUN (no changes). Add --apply to execute.\n");

  // 1) Create / update Dr. Sanket Lodha
  if (sanketEmail) {
    const existing = await prisma.user.findUnique({ where: { email: sanketEmail } });
    if (!existing && (!sanketPassword || sanketPassword.length < 8)) {
      throw new Error("New account needs --sanket-password (min 8 characters).");
    }
    console.log(
      `${existing ? "Update" : "Create"}: Dr. Sanket Lodha <${sanketEmail}> as ${sanketRole}`
    );
    if (apply) {
      await prisma.user.upsert({
        where: { email: sanketEmail },
        update: { fullName: "Dr. Sanket Lodha", role: sanketRole, isActive: true, deactivatedReason: null },
        create: {
          fullName: "Dr. Sanket Lodha",
          email: sanketEmail,
          passwordHash: await bcrypt.hash(sanketPassword!, 10),
          role: sanketRole,
          isActive: true,
        },
      });
    }
  }

  // 2) Everyone else loses access
  const keep = new Set([...ALWAYS_KEEP, ...(sanketEmail ? [sanketEmail] : [])]);
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" } });

  let removed = 0;
  let kept = 0;
  for (const u of users) {
    const isSanketByName = /sanket\s+lodha/i.test(u.fullName);
    if (keep.has(u.email.toLowerCase()) || isSanketByName) {
      console.log(`KEEP     ${u.email}  (${u.fullName}, ${u.role})`);
      if (!u.isActive && apply) {
        await prisma.user.update({ where: { id: u.id }, data: { isActive: true, deactivatedReason: null } });
      }
      kept++;
      continue;
    }
    console.log(`REMOVE   ${u.email}  (${u.fullName}, ${u.role})`);
    removed++;
    if (!apply) continue;
    if (hardDelete) {
      try {
        await prisma.user.delete({ where: { id: u.id } });
        continue;
      } catch {
        console.log("         has linked records -> deactivated instead of deleted");
      }
    }
    await prisma.user.update({
      where: { id: u.id },
      data: { isActive: false, deactivatedReason: "Admin access restricted by Super Admin" },
    });
  }

  console.log(`\n${apply ? "Done" : "Preview"}: keep ${kept}, remove ${removed}.`);
  if (!sanketEmail && !users.some((u) => /sanket\s+lodha/i.test(u.fullName))) {
    console.log("NOTE: Dr. Sanket Lodha has no account yet. Re-run with --sanket-email and --sanket-password.");
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error("restrict-admins error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
