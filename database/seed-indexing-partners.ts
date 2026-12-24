/**
 * Idempotent seed of the 12 indexing partners (logo + verification link) into
 * the IndexingPartner table that Admin -> CMS manages.
 *
 *   npm run db:indexing -- --dry-run
 *   npm run db:indexing
 *
 * Existing rows are matched by name (case/punctuation-insensitive, including the
 * earlier "ImpactFactroService" spelling) and updated in place; missing partners
 * are created. Rows an editor added for other partners are left untouched.
 * Note: logo and link of the 12 canonical partners are overwritten with the
 * official values from src/backend/data/indexing-partners.ts.
 */
import { PrismaClient } from "@prisma/client";
import { CANONICAL_INDEXING_PARTNERS, findCanonicalPartner } from "../src/backend/data/indexing-partners";

const prisma = new PrismaClient();
const dryRun = process.argv.includes("--dry-run");

async function main() {
  const rows = await prisma.indexingPartner.findMany({ orderBy: { displayOrder: "asc" } });
  const claimed = new Set<string>();
  let created = 0;
  let updated = 0;

  for (const [idx, canon] of CANONICAL_INDEXING_PARTNERS.entries()) {
    const existing = rows.find(
      (r) => !claimed.has(r.id) && findCanonicalPartner(r.name)?.name === canon.name
    );
    const data = {
      name: canon.name,
      logoUrl: canon.logoUrl,
      profileUrl: canon.profileUrl,
      badgeNote: existing?.badgeNote ?? canon.badgeNote,
      displayOrder: idx + 1,
      isActive: true,
    };
    if (existing) {
      claimed.add(existing.id);
      console.log(`  update  ${existing.name}${existing.name !== canon.name ? ` -> ${canon.name}` : ""}`);
      if (!dryRun) await prisma.indexingPartner.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      console.log(`  create  ${canon.name}`);
      if (!dryRun) await prisma.indexingPartner.create({ data });
      created++;
    }
  }

  const others = rows.filter((r) => !claimed.has(r.id));
  if (others.length) {
    console.log(`  kept ${others.length} other partner(s): ${others.map((o) => o.name).join(", ")} (not modified)`);
  }
  console.log(`${dryRun ? "[dry run] " : ""}${created} created, ${updated} updated.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
