"use client";

import { useState } from "react";
import { Check, Copy, Quote } from "lucide-react";

interface CitationWidgetProps {
  title: string;
  journalTitle: string;
  authors: string[];
  year: number;
  volumeNumber: number;
  issueNumber: number;
  /** Special issues are cited as "Special Issue", never by their internal issue number. */
  specialIssue?: boolean;
  pageRange: string | null;
  doi: string | null;
  paperId: string;
}

type FormatKey = "APA" | "MLA" | "IEEE" | "BibTeX";

export function CitationWidget({
  title,
  journalTitle,
  authors,
  year,
  volumeNumber,
  issueNumber,
  specialIssue = false,
  pageRange,
  doi,
  paperId,
}: CitationWidgetProps) {
  const [format, setFormat] = useState<FormatKey>("APA");
  const [copied, setCopied] = useState(false);

  const authorJoined = authors.join(", ");
  const pages = pageRange ? `, pp. ${pageRange}` : "";
  const doiStr = doi ? ` https://doi.org/${doi}` : "";

  const issueText = specialIssue ? "Special Issue" : String(issueNumber);
  const mlaIssue = specialIssue ? "special issue" : `no. ${issueNumber}`;

  const citations: Record<FormatKey, string> = {
    APA: `${authorJoined} (${year}). ${title}. ${journalTitle}, ${volumeNumber}(${issueText})${
      pageRange ? `, ${pageRange}` : ""
    }.${doiStr}`,
    MLA: `${authorJoined}. "${title}." ${journalTitle}, vol. ${volumeNumber}, ${mlaIssue}, ${year}${pages}.${doiStr}`,
    IEEE: `${authorJoined}, "${title}," ${journalTitle}, vol. ${volumeNumber}, ${mlaIssue}${pages}, ${year}.${
      doi ? ` doi: ${doi}.` : ""
    }`,
    BibTeX: `@article{${paperId.replace(/[^a-zA-Z0-9]/g, "_")},
  author = {${authors.join(" and ")}},
  title = {${title}},
  journal = {${journalTitle}},
  year = {${year}},
  volume = {${volumeNumber}},
  number = {${issueText}}${
      pageRange ? `,\n  pages = {${pageRange}}` : ""
    }${doi ? `,\n  doi = {${doi}}` : ""}
}`,
  };

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(citations[format]);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="liquid-glass rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-navy">
          <Quote className="w-4 h-4 text-gold" aria-hidden="true" />
          <h3 className="text-base font-serif font-bold">Cite This Article</h3>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["APA", "MLA", "IEEE", "BibTeX"] as FormatKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFormat(key)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                format === key
                  ? "bg-navy text-white"
                  : "bg-white/75 text-slate-700 border border-slate-200 hover:bg-navy-50"
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      <pre className="bg-white/70 border border-slate-200/80 rounded-xl p-3.5 text-xs text-slate-800 whitespace-pre-wrap font-mono leading-relaxed">
        {citations[format]}
      </pre>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleCopy}
          className="liquid-btn inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Copied {format}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy {format} Citation</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
