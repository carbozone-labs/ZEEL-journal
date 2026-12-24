/**
 * Renames the journal inside text already stored in the database.
 *   npx tsx database/rename-journal.ts          (preview)
 *   npx tsx database/rename-journal.ts --apply
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const NEW = "Zeel Multidisciplinary Research Journal";

function rename(text: string): string {
  return text
    .replace(/BODHIVRUKSHA JOURNAL OF DIVERSE DISCIPLINE/g, NEW.toUpperCase())
    .replace(/Bodhivruksha Journal of Diverse Discipline/gi, NEW)
    .replace(/BJDD (Academic Journal|Journal|JOURNAL)(?![A-Za-z])/g, "Zeel Journal")
    .replace(/BJDD(?![A-Za-z_])/g, "Zeel Journal")
    .replace(/Bodhivruksha/gi, "Zeel")
    .replace(/ZMRJ/g, "Zeel Journal")
    .replace(/बोधिवृक्ष/g, "झील");
}

const MODELS = [
  "journalSetting", "announcement", "faq", "cmsPageContent", "blogPost",
  "downloadTemplate", "subjectArea", "indexingPartner", "editorialBoardMember",
] as const;
// Identifiers and addresses must stay as they are.
const SKIP = new Set(["id", "key", "slug", "email"]);

async function main() {
  const apply = process.argv.includes("--apply");
  console.log("Database:", new URL(process.env.DATABASE_URL!).host);
  for (const model of MODELS) {
    const table = prisma[model] as any;
    let changed = 0;
    for (const row of await table.findMany()) {
      const data: Record<string, unknown> = {};
      for (const [field, value] of Object.entries(row)) {
        if (SKIP.has(field) || value === null || value instanceof Date) continue;
        if (typeof value !== "string" && typeof value !== "object") continue;
        const before = JSON.stringify(value);
        const after = rename(before);
        if (after !== before) data[field] = JSON.parse(after);
      }
      if (Object.keys(data).length === 0) continue;
      changed++;
      if (apply) await table.update({ where: { id: row.id }, data });
    }
    console.log(`  ${model}: ${changed}`);
  }
  console.log(apply ? "Done." : "PREVIEW only. Add --apply to save.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
