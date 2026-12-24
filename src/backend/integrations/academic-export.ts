export interface ExportableArticle {
  paperId: string;
  registrationId: string | null;
  title: string;
  abstract: string;
  keywords: string[];
  doi: string | null;
  pageRange: string | null;
  publishedAt: Date;
  volumeNumber: number;
  issueNumber: number;
  publicationYear: number;
  journalTitle: string;
  issnOnline: string;
  fundingStatement?: string | null;
  ethicsApproval?: string | null;
  conflictOfInterest?: string | null;
  dataAvailability?: string | null;
  aiUseDisclosure?: string | null;
  authors: {
    fullName: string;
    institution: string;
  }[];
}

export type ExportFormat = "crossref" | "zenodo" | "jats" | "bibtex" | "ris";

export function validateExportableArticle(
  article: ExportableArticle,
  format: ExportFormat
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!article.journalTitle?.trim()) errors.push("Journal title is required.");
  if (!article.issnOnline?.trim()) errors.push("Online ISSN is required.");
  if (!article.title?.trim()) errors.push("Article title is required.");
  if (!article.authors || article.authors.length === 0) {
    errors.push("At least one author is required.");
  }
  if (!(article.publishedAt instanceof Date) || Number.isNaN(article.publishedAt.getTime())) {
    errors.push("Valid publication date is required.");
  }
  if (format === "crossref") {
    if (!article.doi?.trim() || !/^10\.\d{4,9}\/\S+$/.test(article.doi.trim())) {
      errors.push("A valid DOI (e.g. 10.xxxx/...) is required for Crossref XML export/deposit.");
    }
  }

  return { valid: errors.length === 0, errors };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildZenodoJson(article: ExportableArticle): string {
  const payload = {
    metadata: {
      title: article.title,
      upload_type: "publication",
      publication_type: "article",
      publication_date: article.publishedAt.toISOString().slice(0, 10),
      creators: article.authors.map((a) => ({
        name: a.fullName,
        affiliation: a.institution,
      })),
      description: article.abstract,
      keywords: article.keywords,
      access_right: "open",
      license: "cc-by-4.0",
      journal_title: article.journalTitle,
      journal_volume: String(article.volumeNumber),
      journal_issue: String(article.issueNumber),
      journal_pages: article.pageRange || undefined,
      related_identifiers: article.doi
        ? [
            {
              identifier: article.doi,
              relation: "isIdenticalTo",
              scheme: "doi",
            },
          ]
        : [],
    },
  };

  return JSON.stringify(payload, null, 2);
}

export function buildCrossrefXml(article: ExportableArticle): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";
  const timestamp = Date.now();
  const [firstPage, lastPage] = (article.pageRange || "1-10").split(/[-–]/);
  const year = article.publishedAt.getUTCFullYear();
  const month = String(article.publishedAt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(article.publishedAt.getUTCDate()).padStart(2, "0");

  const contributorsXml = article.authors
    .map((a, idx) => {
      const parts = a.fullName.trim().split(/\s+/);
      const surname = parts.length > 1 ? parts[parts.length - 1] : parts[0];
      const given =
        parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0];
      return `        <person_name sequence="${
        idx === 0 ? "first" : "additional"
      }" contributor_role="author">
          <given_name>${escapeXml(given)}</given_name>
          <surname>${escapeXml(surname)}</surname>
          <affiliation>${escapeXml(a.institution)}</affiliation>
        </person_name>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<doi_batch xmlns="http://www.crossref.org/schema/5.3.1" version="5.3.1">
  <head>
    <doi_batch_id>${escapeXml(article.paperId)}-${timestamp}</doi_batch_id>
    <timestamp>${timestamp}</timestamp>
    <depositor>
      <depositor_name>${escapeXml(article.journalTitle)}</depositor_name>
      <email_address>editor@bjddjournal.org</email_address>
    </depositor>
    <registrant>${escapeXml(article.journalTitle)}</registrant>
  </head>
  <body>
    <journal>
      <journal_metadata language="en">
        <full_title>${escapeXml(article.journalTitle)}</full_title>
        <issn media_type="electronic">${escapeXml(article.issnOnline)}</issn>
      </journal_metadata>
      <journal_issue>
        <publication_date media_type="online">
          <month>${month}</month>
          <day>${day}</day>
          <year>${year}</year>
        </publication_date>
        <journal_volume>
          <volume>${article.volumeNumber}</volume>
        </journal_volume>
        <issue>${article.issueNumber}</issue>
      </journal_issue>
      <journal_article publication_type="full_text">
        <titles>
          <title>${escapeXml(article.title)}</title>
        </titles>
        <contributors>
${contributorsXml}
        </contributors>
        <publication_date media_type="online">
          <month>${month}</month>
          <day>${day}</day>
          <year>${year}</year>
        </publication_date>
        <pages>
          <first_page>${escapeXml((firstPage || "1").trim())}</first_page>
          <last_page>${escapeXml((lastPage || "10").trim())}</last_page>
        </pages>
        <doi_data>
          <doi>${escapeXml(article.doi || `10.5281/${article.paperId}`)}</doi>
          <resource>${siteUrl}/article/${encodeURIComponent(article.paperId)}</resource>
        </doi_data>
      </journal_article>
    </journal>
  </body>
</doi_batch>`;
}

export function buildJatsXml(article: ExportableArticle): string {
  const year = article.publishedAt.getUTCFullYear();
  const month = String(article.publishedAt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(article.publishedAt.getUTCDate()).padStart(2, "0");
  const [firstPage, lastPage] = (article.pageRange || "1-10").split(/[-–]/);

  const contribs = article.authors
    .map((a) => {
      const parts = a.fullName.trim().split(/\s+/);
      const surname = parts.length > 1 ? parts[parts.length - 1] : parts[0];
      const given =
        parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0];
      return `        <contrib contrib-type="author">
          <name><surname>${escapeXml(surname)}</surname><given-names>${escapeXml(given)}</given-names></name>
          <aff>${escapeXml(a.institution)}</aff>
        </contrib>`;
    })
    .join("\n");

  const keywordsXml = article.keywords
    .map((kw) => `        <kwd>${escapeXml(kw)}</kwd>`)
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<article xmlns:xlink="http://www.w3.org/1999/xlink" article-type="research-article" dtd-version="1.3">
  <front>
    <journal-meta>
      <journal-title-group>
        <journal-title>${escapeXml(article.journalTitle)}</journal-title>
      </journal-title-group>
      <issn pub-type="epub">${escapeXml(article.issnOnline)}</issn>
    </journal-meta>
    <article-meta>
      <article-id pub-id-type="publisher-id">${escapeXml(article.paperId)}</article-id>
      ${article.doi ? `<article-id pub-id-type="doi">${escapeXml(article.doi)}</article-id>` : ""}
      <title-group>
        <article-title>${escapeXml(article.title)}</article-title>
      </title-group>
      <contrib-group>
${contribs}
      </contrib-group>
      <pub-date pub-type="epub">
        <day>${day}</day>
        <month>${month}</month>
        <year>${year}</year>
      </pub-date>
      <volume>${article.volumeNumber}</volume>
      <issue>${article.issueNumber}</issue>
      <fpage>${escapeXml((firstPage || "1").trim())}</fpage>
      <lpage>${escapeXml((lastPage || "10").trim())}</lpage>
      <abstract>
        <p>${escapeXml(article.abstract)}</p>
      </abstract>
      <kwd-group>
${keywordsXml}
      </kwd-group>
    </article-meta>
  </front>
</article>`;
}

export function buildBibtex(article: ExportableArticle): string {
  const key = article.paperId.replace(/[^a-zA-Z0-9]/g, "_");
  return `@article{${key},
  author = {${article.authors.map((a) => a.fullName).join(" and ")}},
  title = {${article.title}},
  journal = {${article.journalTitle}},
  year = {${article.publicationYear}},
  volume = {${article.volumeNumber}},
  number = {${article.issueNumber}}${
    article.pageRange ? `,\n  pages = {${article.pageRange}}` : ""
  }${article.doi ? `,\n  doi = {${article.doi}}` : ""}
}
`;
}

export function buildRis(article: ExportableArticle): string {
  const [firstPage, lastPage] = (article.pageRange || "").split(/[-–]/);
  const lines = [
    "TY  - JOUR",
    `TI  - ${article.title}`,
    ...article.authors.map((a) => `AU  - ${a.fullName}`),
    `JO  - ${article.journalTitle}`,
    `SN  - ${article.issnOnline}`,
    `PY  - ${article.publicationYear}`,
    `VL  - ${article.volumeNumber}`,
    `IS  - ${article.issueNumber}`,
    ...(firstPage ? [`SP  - ${firstPage.trim()}`] : []),
    ...(lastPage ? [`EP  - ${lastPage.trim()}`] : []),
    ...(article.doi ? [`DO  - ${article.doi}`] : []),
    ...article.keywords.map((kw) => `KW  - ${kw}`),
    `AB  - ${article.abstract}`,
    "ER  - ",
  ];
  return lines.join("\n") + "\n";
}

export interface DepositResult {
  mode: "MANUAL_EXPORT" | "API_DEPOSIT";
  configured: boolean;
  depositStatus: "EXPORTED_READY" | "SUBMITTED" | "FAILED";
  externalRecordId?: string;
  message: string;
  responsePayload?: unknown;
}

export async function depositToCrossref(
  article: ExportableArticle
): Promise<DepositResult> {
  const username = process.env.CROSSREF_USERNAME;
  const password = process.env.CROSSREF_PASSWORD;

  if (!username || !password) {
    return {
      mode: "MANUAL_EXPORT",
      configured: false,
      depositStatus: "EXPORTED_READY",
      message:
        "Manual Export Mode (Configure provider credentials in System Settings to enable direct API deposit)",
    };
  }

  const xml = buildCrossrefXml(article);
  const form = new FormData();
  form.append("operation", "doMDUpload");
  form.append("login_id", username);
  form.append("login_passwd", password);
  form.append(
    "fname",
    new Blob([xml], { type: "application/xml" }),
    `${article.paperId}-crossref.xml`
  );

  try {
    const res = await fetch("https://doi.crossref.org/servlet/deposit", {
      method: "POST",
      body: form,
    });
    const text = await res.text();
    if (!res.ok) {
      return {
        mode: "API_DEPOSIT",
        configured: true,
        depositStatus: "FAILED",
        message: `Crossref deposit failed with HTTP ${res.status}`,
        responsePayload: { status: res.status, body: text.slice(0, 1000) },
      };
    }
    return {
      mode: "API_DEPOSIT",
      configured: true,
      depositStatus: "SUBMITTED",
      message: "Crossref deposit batch submitted successfully.",
      responsePayload: { status: res.status, body: text.slice(0, 1000) },
    };
  } catch (err) {
    return {
      mode: "API_DEPOSIT",
      configured: true,
      depositStatus: "FAILED",
      message: err instanceof Error ? err.message : "Crossref network failure",
    };
  }
}

export async function depositToZenodo(
  article: ExportableArticle
): Promise<DepositResult> {
  const token = process.env.ZENODO_ACCESS_TOKEN;

  if (!token) {
    return {
      mode: "MANUAL_EXPORT",
      configured: false,
      depositStatus: "EXPORTED_READY",
      message:
        "Manual Export Mode (Configure provider credentials in System Settings to enable direct API deposit)",
    };
  }

  try {
    const res = await fetch("https://zenodo.org/api/deposit/depositions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: buildZenodoJson(article),
    });
    const data = (await res.json().catch(() => null)) as {
      id?: number | string;
      message?: string;
    } | null;

    if (!res.ok) {
      return {
        mode: "API_DEPOSIT",
        configured: true,
        depositStatus: "FAILED",
        message: data?.message || `Zenodo deposit failed with HTTP ${res.status}`,
        responsePayload: data,
      };
    }

    return {
      mode: "API_DEPOSIT",
      configured: true,
      depositStatus: "SUBMITTED",
      externalRecordId: data?.id ? String(data.id) : undefined,
      message: "Zenodo deposition draft created successfully.",
      responsePayload: data,
    };
  } catch (err) {
    return {
      mode: "API_DEPOSIT",
      configured: true,
      depositStatus: "FAILED",
      message: err instanceof Error ? err.message : "Zenodo network failure",
    };
  }
}
