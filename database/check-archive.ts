/**
 * READ-ONLY check: compares the database with the imported backups and lists any
 * article that is NOT part of them (for example sample/demo or manually added rows).
 *
 *   npm run db:check-archive
 */
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const dataDir = path.join(process.cwd(), "database", "data");
  const archive = JSON.parse(fs.readFileSync(path.join(dataDir, "bjdd_archive_data.json"), "utf8"));
  const special = JSON.parse(fs.readFileSync(path.join(dataDir, "bjdd_special_issues.json"), "utf8"));

  const known = new Set<string>();
  const expected = new Map<string, number>();
  for (const i of archive.issues) {
    expected.set(`${i.volume}.${i.issue}`, i.articles.length);
    for (const a of i.articles) known.add(a.paper_id);
  }
  for (const s of special) for (const a of s.articles) known.add(a.paper_id);
  // Paper IDs the importer had to change (see ARTICLE_OVERRIDES).
  for (const id of ["BJDD202638", "BJDD202519-V1I3"]) known.add(id);

  const issues = await prisma.issue.findMany({
    where: { issueType: "REGULAR" },
    include: { volume: true, _count: { select: { articles: true } } },
    orderBy: [{ volume: { volumeNumber: "asc" } }, { issueNumber: "asc" }],
  });
  console.log("Regular issues: articles in database vs. imported backup");
  for (const i of issues) {
    const exp = expected.get(`${i.volume.volumeNumber}.${i.issueNumber}`);
    const flag = exp === undefined ? "  <- not in backup" : exp !== i._count.articles ? "  <- MISMATCH" : "";
    console.log(`  Vol ${i.volume.volumeNumber} Issue ${i.issueNumber}: ${i._count.articles} (backup: ${exp ?? "-"})${flag}`);
  }

  const extra = await prisma.article.findMany({
    where: { paperId: { notIn: [...known] } },
    select: { paperId: true, title: true, submissionId: true, issue: { select: { issueNumber: true, volume: { select: { volumeNumber: true } } } } },
  });
  console.log(`\nArticles in the database that are NOT in the backups: ${extra.length}`);
  for (const a of extra) {
    console.log(`  ${a.paperId}  (Vol ${a.issue.volume.volumeNumber} Issue ${a.issue.issueNumber}${a.submissionId ? ", from a real submission" : ""})  ${a.title.slice(0, 70)}`);
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
