"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, FilePlus2 } from "lucide-react";

const PUBLIC_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://bjddjournal.org"
).replace(/\/$/, "");

interface PubArticle {
  id: string;
  paperId: string;
  title: string;
  doi: string | null;
  pageRange: string | null;
  issueLabel: string;
  versions: {
    id: string;
    versionNumber: number;
    versionLabel: string;
    changeSummary: string | null;
  }[];
  notices: {
    id: string;
    noticeType: string;
    noticeTitle: string;
    effectiveDate: string;
  }[];
}

export function PublicationsManagerClient({
  articles,
}: {
  articles: PubArticle[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [noticeTarget, setNoticeTarget] = useState<PubArticle | null>(null);
  const [noticeType, setNoticeType] = useState("CORRECTION");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");

  const [versionTarget, setVersionTarget] = useState<PubArticle | null>(null);
  const [versionLabel, setVersionLabel] = useState("CORRECTED_VERSION");
  const [changeSummary, setChangeSummary] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visible = articles.filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      a.paperId.toLowerCase().includes(q) ||
      a.title.toLowerCase().includes(q) ||
      (a.doi || "").toLowerCase().includes(q)
    );
  });

  async function submitNotice(e: React.FormEvent) {
    e.preventDefault();
    if (!noticeTarget) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/publications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ISSUE_NOTICE",
        articleId: noticeTarget.id,
        noticeType,
        noticeTitle,
        noticeBody,
      }),
    });
    const data = await res.json();
    setBusy(false);
    setNoticeTarget(null);
    setNoticeTitle("");
    setNoticeBody("");
    setMessage(
      data.success
        ? `Issued ${noticeType} notice on ${noticeTarget.paperId}.`
        : data.message
    );
    router.refresh();
  }

  async function submitVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!versionTarget || !pdfFile) return;
    setBusy(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("articleId", versionTarget.id);
    fd.append("versionLabel", versionLabel);
    fd.append("changeSummary", changeSummary);
    fd.append("pdfFile", pdfFile);
    const res = await fetch("/api/admin/publications", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    setBusy(false);
    setVersionTarget(null);
    setChangeSummary("");
    setPdfFile(null);
    setMessage(
      data.success
        ? `Published v${data.version.versionNumber} for ${versionTarget.paperId}.`
        : data.message
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <input
          type="search"
          placeholder="Search published articles by Paper ID, Title, or DOI..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-3">
        {visible.map((art) => (
          <div
            key={art.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <Link
                  href={`${PUBLIC_SITE_URL}/article/${encodeURIComponent(art.paperId)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs font-bold text-gold-700 hover:underline"
                >
                  {art.paperId} • {art.issueLabel}
                </Link>
                <h3 className="text-base font-serif font-bold text-navy mt-0.5">
                  {art.title}
                </h3>
                <p className="text-xs text-slate-500">
                  DOI: {art.doi || "—"} | Pages: {art.pageRange || "—"} |
                  Versions: {art.versions.length || 1} | Notices:{" "}
                  {art.notices.length}
                </p>
              </div>
              <div className="flex flex-wrap items-start gap-2">
                <button
                  type="button"
                  onClick={() => setVersionTarget(art)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>New Version</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNoticeTarget(art)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-400 bg-amber-50 text-amber-800 text-xs font-semibold"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Issue Notice</span>
                </button>
              </div>
            </div>

            {art.notices.length > 0 && (
              <div className="space-y-1">
                {art.notices.map((n) => (
                  <div
                    key={n.id}
                    className={`text-xs px-3 py-1.5 rounded font-semibold ${
                      n.noticeType === "RETRACTION"
                        ? "bg-red-50 text-red-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    [{n.noticeType}] {n.noticeTitle} (
                    {n.effectiveDate.slice(0, 10)})
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {noticeTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitNotice}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-lg font-serif font-bold text-navy">
              Issue Post-Publication Notice — {noticeTarget.paperId}
            </h2>
            <select
              value={noticeType}
              onChange={(e) => setNoticeType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="CORRECTION">CORRECTION</option>
              <option value="EXPRESSION_OF_CONCERN">EXPRESSION_OF_CONCERN</option>
              <option value="RETRACTION">RETRACTION</option>
            </select>
            <input
              type="text"
              required
              minLength={5}
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Notice Title (e.g., Erratum: Table 2 Correction)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              required
              minLength={15}
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder="Detailed explanation of correction, concern, or retraction..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoticeTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold"
              >
                Publish Notice
              </button>
            </div>
          </form>
        </div>
      )}

      {versionTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitVersion}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-lg font-serif font-bold text-navy">
              Upload New Article Version — {versionTarget.paperId}
            </h2>
            <select
              value={versionLabel}
              onChange={(e) => setVersionLabel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="CORRECTED_VERSION">CORRECTED_VERSION</option>
              <option value="RETRACTED_WATERMARKED">
                RETRACTED_WATERMARKED
              </option>
            </select>
            <input
              type="text"
              value={changeSummary}
              onChange={(e) => setChangeSummary(e.target.value)}
              placeholder="Change summary (preserved in version history)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="file"
              accept=".pdf,application/pdf"
              required
              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
              className="text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVersionTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
              >
                Upload Version
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
