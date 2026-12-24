# Special Issues & Conferences import

3 special issues / conferences and 24 papers from `bjdd_special_issues_backup.zip`.

## Deploy
```bash
npx prisma migrate deploy                    # adds Issue.slug/title/organizer/eventDate/description; Article.registrationId nullable
npm run db:special-issues -- --dry-run --backup /path/to/bjdd_special_issues_backup   # validate only
npm run db:special-issues -- --backup /path/to/bjdd_special_issues_backup             # import (idempotent)
```
Banners (`public/images/special-issues/`) and PDFs (`public/published-articles/2026/`) are already in the full
project zip; `--backup` is then optional. Run `npm run db:archive` first on a fresh database (Volume 2 must exist;
the importer creates it if missing).

## Model
Special issues are `Issue` rows (`issueType = SPECIAL_CONFERENCE`) in Volume 2 with internal numbers 7-9
(1-6 are the regular bi-monthly issues). Papers are normal `Article` rows, so view/download/search/OAI/sitemap work.
Banner = `Issue.coverImageUrl`. Public pages: `/special-issues`, `/special-issues/<slug-or-id>`
(aliases `/conferences`, `/special-issues-conferences`). `/archives/2/7` etc. redirect to the special page.

| # | Slug | Date | Host | Papers |
|---|------|------|------|--------|
| 7 | emerging-frontiers-in-ai-and-intelligent-systems | 20 Oct 2026 | (not supplied) | 12 |
| 8 | indian-economy-in-transition-national-conference | 28 Oct 2026 | GVISH, Amravati | 12 |
| 9 | global-perspectives-international-research-trends | (not announced) | (not supplied) | 0 |

Titles, dates and host come from the editors' brief (`SPECIAL_ISSUE_META` in `prisma/special-issues-plan.ts`);
the scrape's per-issue title was only the journal name.

## Data quality in the backup (and what was done)
* `registration_id`, `doi`, `pages` are empty for all 24 papers -> stored as NULL (UI hides them).
* 22/24 abstracts were truncated with "..." and 2 "abstracts" were the author list. Full abstracts were
  recovered from the PDFs (22 prefix-verified against the backup text, 2 taken directly). Keywords (23/24) also come
  from the PDFs. Reproduce with `scripts/extract-special-issue-abstracts.py` -> `prisma/data/special_issues_pdf_extract.json`.
* Authors have no affiliations in the backup (stored empty, hidden in UI).
* Article date = the special issue's date. Special-issue papers are cited as "Special Issue" (no issue number).
