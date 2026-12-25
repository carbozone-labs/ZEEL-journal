import { NextResponse } from "next/server";
import { prisma } from "@backend/utils/prisma";
import { getJournalConfig } from "@backend/data/journal-data";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapOaiPmh(
  baseUrl: string,
  params: Record<string, string | null>,
  bodyXml: string
): NextResponse {
  const responseDate = new Date().toISOString();
  const attrs = Object.entries(params)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}="${escapeXml(v as string)}"`)
    .join(" ");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/ http://www.openarchives.org/OAI/2.0/OAI-PMH.xsd">
  <responseDate>${responseDate}</responseDate>
  <request ${attrs}>${escapeXml(baseUrl)}</request>
${bodyXml}
</OAI-PMH>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const verb = url.searchParams.get("verb");
  let metadataPrefix = url.searchParams.get("metadataPrefix");
  let setParam = url.searchParams.get("set");
  let fromParam = url.searchParams.get("from");
  let untilParam = url.searchParams.get("until");

  // Flow control (OAI-PMH 2.0 section 3.5): a stateless resumptionToken carries
  // the offset and the original selection criteria.
  const OAI_PAGE_SIZE = 100;
  let offset = 0;
  const tokenParam = url.searchParams.get("resumptionToken");
  let badToken = false;
  if (tokenParam) {
    try {
      const t = JSON.parse(Buffer.from(tokenParam, "base64url").toString("utf8")) as {
        o: number;
        m: string | null;
        s: string | null;
        f: string | null;
        u: string | null;
      };
      if (!Number.isInteger(t.o) || t.o < 0) throw new Error("bad offset");
      offset = t.o;
      metadataPrefix = t.m;
      setParam = t.s;
      fromParam = t.f;
      untilParam = t.u;
    } catch {
      badToken = true;
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org";
  const baseUrl = `${siteUrl}/api/oai`;

  let journalTitle = "Zeel Multidisciplinary Research Journal";
  let adminEmail = "sanketrl1008@gmail.com";
  let issnOnline = "3139-1486";
  try {
    const config = await getJournalConfig();
    journalTitle = config.journalTitle;
    adminEmail = config.contactEmail;
    issnOnline = config.issnOnline;
  } catch {
    // Fallback when DB is offline in non-DB checks
  }

  if (!verb) {
    return wrapOaiPmh(
      baseUrl,
      {},
      `  <error code="badVerb">Missing required verb parameter.</error>`
    );
  }

  if (verb === "Identify") {
    return wrapOaiPmh(
      baseUrl,
      { verb },
      `  <Identify>
    <repositoryName>${escapeXml(journalTitle)}</repositoryName>
    <baseURL>${escapeXml(baseUrl)}</baseURL>
    <protocolVersion>2.0</protocolVersion>
    <adminEmail>${escapeXml(adminEmail)}</adminEmail>
    <earliestDatestamp>2024-01-01T00:00:00Z</earliestDatestamp>
    <deletedRecord>no</deletedRecord>
    <granularity>YYYY-MM-DDThh:mm:ssZ</granularity>
  </Identify>`
    );
  }

  if (verb === "ListMetadataFormats") {
    return wrapOaiPmh(
      baseUrl,
      { verb },
      `  <ListMetadataFormats>
    <metadataFormat>
      <metadataPrefix>oai_dc</metadataPrefix>
      <schema>http://www.openarchives.org/OAI/2.0/oai_dc.xsd</schema>
      <metadataNamespace>http://www.openarchives.org/OAI/2.0/oai_dc/</metadataNamespace>
    </metadataFormat>
  </ListMetadataFormats>`
    );
  }

  if (verb === "ListSets") {
    const issues = await prisma.issue.findMany({
      include: { volume: true },
      orderBy: [{ volume: { volumeNumber: "asc" } }, { issueNumber: "asc" }],
    });

    const setsXml = issues
      .map(
        (iss) => `    <set>
      <setSpec>vol${iss.volume.volumeNumber}:issue${iss.issueNumber}</setSpec>
      <setName>${escapeXml(
        `Volume ${iss.volume.volumeNumber}, Issue ${iss.issueNumber} (${iss.periodLabel})`
      )}</setName>
    </set>`
      )
      .join("\n");

    return wrapOaiPmh(
      baseUrl,
      { verb },
      `  <ListSets>\n${setsXml}\n  </ListSets>`
    );
  }

  if (verb === "ListRecords" || verb === "ListIdentifiers") {
    if (badToken) {
      return wrapOaiPmh(
        baseUrl,
        { verb },
        `  <error code="badResumptionToken">The resumptionToken is invalid or expired.</error>`
      );
    }
    if (metadataPrefix && metadataPrefix !== "oai_dc") {
      return wrapOaiPmh(
        baseUrl,
        { verb, metadataPrefix },
        `  <error code="cannotDisseminateFormat">Only oai_dc is supported.</error>`
      );
    }

    if (!metadataPrefix) {
      return wrapOaiPmh(
        baseUrl,
        { verb },
        `  <error code="badArgument">Missing required metadataPrefix parameter.</error>`
      );
    }

    const publishedFilter: { gte?: Date; lte?: Date } = {};
    if (fromParam) {
      const d = new Date(fromParam);
      if (!Number.isNaN(d.getTime())) publishedFilter.gte = d;
    }
    if (untilParam) {
      const d = new Date(untilParam);
      if (!Number.isNaN(d.getTime())) publishedFilter.lte = d;
    }

    let issueSetFilter: { volume?: { volumeNumber: number }; issueNumber?: number } | undefined;
    if (setParam) {
      const match = /^vol(\d+):issue(\d+)$/i.exec(setParam);
      if (match) {
        issueSetFilter = {
          volume: { volumeNumber: Number(match[1]) },
          issueNumber: Number(match[2]),
        };
      }
    }

    const where = {
      ...(Object.keys(publishedFilter).length > 0
        ? { publishedAt: publishedFilter }
        : {}),
      ...(issueSetFilter ? { issue: issueSetFilter } : {}),
    };
    const [total, fetched] = await Promise.all([
      prisma.article.count({ where }),
      prisma.article.findMany({
        where,
        include: {
          issue: { include: { volume: true } },
          authors: { orderBy: { authorOrder: "asc" } },
        },
        // id breaks ties: articles of one issue share a publishedAt date.
        orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        skip: offset,
        take: OAI_PAGE_SIZE,
      }),
    ]);
    const articles = fetched;
    const nextOffset = offset + articles.length;
    const resumptionXml =
      nextOffset < total
        ? `\n    <resumptionToken completeListSize="${total}" cursor="${offset}">${Buffer.from(
            JSON.stringify({
              o: nextOffset,
              m: metadataPrefix,
              s: setParam,
              f: fromParam,
              u: untilParam,
            })
          ).toString("base64url")}</resumptionToken>`
        : tokenParam
          ? `\n    <resumptionToken completeListSize="${total}" cursor="${offset}"/>`
          : "";
    const requestParams: Record<string, string | null> = tokenParam
      ? { verb, resumptionToken: tokenParam }
      : { verb, metadataPrefix, set: setParam };

    if (verb === "ListIdentifiers") {
      const headersXml = articles
        .map(
          (a) => `    <header>
      <identifier>oai:bjddjournal.org:${escapeXml(a.paperId)}</identifier>
      <datestamp>${a.publishedAt.toISOString()}</datestamp>
      <setSpec>vol${a.issue.volume.volumeNumber}:issue${a.issue.issueNumber}</setSpec>
    </header>`
        )
        .join("\n");

      return wrapOaiPmh(
        baseUrl,
        requestParams,
        `  <ListIdentifiers>\n${headersXml}${resumptionXml}\n  </ListIdentifiers>`
      );
    }

    const recordsXml = articles
      .map((a) => {
        const creators = a.authors
          .map((au) => `        <dc:creator>${escapeXml(au.fullName)}</dc:creator>`)
          .join("\n");
        const subjects = a.keywords
          .map((kw) => `        <dc:subject>${escapeXml(kw)}</dc:subject>`)
          .join("\n");
        const articleUrl = `${siteUrl}/article/${encodeURIComponent(a.paperId)}`;
        const doiLine = a.doi
          ? `\n        <dc:identifier>https://doi.org/${escapeXml(a.doi)}</dc:identifier>`
          : "";

        return `    <record>
      <header>
        <identifier>oai:bjddjournal.org:${escapeXml(a.paperId)}</identifier>
        <datestamp>${a.publishedAt.toISOString()}</datestamp>
        <setSpec>vol${a.issue.volume.volumeNumber}:issue${a.issue.issueNumber}</setSpec>
      </header>
      <metadata>
        <oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"
                   xmlns:dc="http://purl.org/dc/elements/1.1/"
                   xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                   xsi:schemaLocation="http://www.openarchives.org/OAI/2.0/oai_dc/ http://www.openarchives.org/OAI/2.0/oai_dc.xsd">
          <dc:title>${escapeXml(a.title)}</dc:title>
${creators}
${subjects}
          <dc:description>${escapeXml(a.abstract)}</dc:description>
          <dc:publisher>${escapeXml(journalTitle)}</dc:publisher>
          <dc:date>${a.publishedAt.toISOString().slice(0, 10)}</dc:date>
          <dc:type>Text</dc:type>
          <dc:format>application/pdf</dc:format>
          <dc:identifier>${escapeXml(articleUrl)}</dc:identifier>${doiLine}
          <dc:source>${escapeXml(journalTitle)}${issnOnline ? ` (ISSN ${escapeXml(issnOnline)})` : ""}, Vol. ${a.issue.volume.volumeNumber}, Issue ${a.issue.issueNumber}</dc:source>
          <dc:rights>CC BY 4.0</dc:rights>
        </oai_dc:dc>
      </metadata>
    </record>`;
      })
      .join("\n");

    return wrapOaiPmh(
      baseUrl,
      requestParams,
      `  <ListRecords>\n${recordsXml}${resumptionXml}\n  </ListRecords>`
    );
  }

  return wrapOaiPmh(
    baseUrl,
    { verb },
    `  <error code="badVerb">Unsupported OAI-PMH verb: ${escapeXml(verb)}</error>`
  );
}
