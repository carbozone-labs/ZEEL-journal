# BJDD archive import

Imports Volumes 1-2, 9 issues and 100 articles from `database/data/bjdd_archive_data.json`.

## Run
```bash
npm run db:archive -- --dry-run                       # validate only (no DB, no file writes)
npm run db:archive -- --pdfs /path/to/backup/pdfs     # copy PDFs + upsert DB (idempotent)
```
PDFs are served from `public/published-articles/<year>/<PaperID>.pdf` (already included in the
full project zip, in which case `--pdfs` is optional).

## Known data defects in the backup (handled in `database/archive-plan.ts` -> `ARTICLE_OVERRIDES`)
| Article | Problem | Handling |
|---|---|---|
| V2I4 "Flutes of Śrī Kṛṣṇa" | paper_id BJDD202637 used twice; its PDF overwritten | ID -> BJDD202638 (sequence gap + RID2026BJDD38); **no PDF** |
| V1I3 "Public Speaking Pedagogy in ELT" | paper_id + registration_id duplicate V2I1 E-Commerce paper | provisional `BJDD202519-V1I3` / `RID2025BJDD19-V1I3`; **no PDF** |
| V2I4 Hindi NEP-2020 (BJDD202629) | PDF is a byte-identical copy of BJDD202628 (other paper) | not linked; **no PDF** |
| V2I3 Marathi AI-filters (BJDD202627) | DOI 10.5281/zenodo.20959158 duplicates BJDD202625 | DOI stored NULL on 202627; verify on Zenodo |
| V1I3 Quantum Biology (BJDD202514) | "Amobi, Uchenna Vivian" is one author | author override |

Upload the three missing PDFs via Admin -> Publications (sets `publishedPdfUrl`), then
edit/confirm the provisional IDs and the DOI.

## Notes
* `database/seed.ts` demo-archive block is now opt-in (`SEED_DEMO_ARCHIVE=true`) and refused if real
  BJDD articles exist. Sample records from the old seed (JRN-*, demo V1 I5) are removed by the importer
  (`--keep-demo` to skip).
* Keyword[0] in the backup was the DOI itself (scrape artifact); it is stored in `doi`, not as a keyword.
* Article `publishedAt` = first day of the issue period (backup has only the year).
* Author affiliations are not in the backup; stored empty and hidden in the UI.
