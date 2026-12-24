"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  FileText,
  Plus,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

type TabKey =
  | "PROFILE"
  | "PAGES"
  | "INDEXING"
  | "TEMPLATES"
  | "ANNOUNCEMENT"
  | "BLOG"
  | "FAQ";

const PAGE_KEYS = [
  "HOME_HERO",
  "ABOUT_JOURNAL",
  "CALL_FOR_PAPERS",
  "ETHICS_POLICY",
  "PEER_REVIEW_POLICY",
  "PLAGIARISM_POLICY",
  "COPYRIGHT_POLICY",
  "CORRECTIONS_RETRACTION_POLICY",
  "OPEN_ACCESS_POLICY",
  "AUTHOR_GUIDELINES",
  "APC_DETAILS",
  "FOOTER_INFO",
] as const;

interface CmsProps {
  settings: { key: string; value: string; description: string | null }[];
  pageContents: {
    pageKey: string;
    titleEn: string;
    titleHi: string | null;
    titleMr: string | null;
    bodyEn: string;
    bodyHi: string | null;
    bodyMr: string | null;
    seoTitle: string | null;
    seoDescription: string | null;
  }[];
  indexingPartners: {
    id: string;
    name: string;
    profileUrl: string | null;
    badgeNote: string | null;
    displayOrder: number;
    isActive: boolean;
  }[];
  announcements: {
    id: string;
    text: string;
    isActive: boolean;
    startsAt: string | null;
    endsAt: string | null;
  }[];
  templates: {
    id: string;
    title: string;
    fileType: string;
    fileUrl: string;
    versionLabel: string;
    category: string;
    isActive: boolean;
  }[];
  blogs: {
    id: string;
    title: string;
    slug: string;
    status: string;
    isPublished: boolean;
    scheduledAt: string | null;
    pdfUrl: string | null;
    pdfName: string | null;
  }[];
  faqs: {
    id: string;
    category: string;
    question: string;
    isVisible: boolean;
  }[];
}

/** Admin schedule times are entered and shown in India Standard Time (IST, UTC+05:30). */
function formatIst(iso: string) {
  return (
    new Date(iso).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
}

export function CmsManagerClient({
  settings,
  pageContents,
  indexingPartners,
  announcements,
  templates,
  blogs,
  faqs,
}: CmsProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("PROFILE");
  const [form, setForm] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [profileMap, setProfileMap] = useState<Record<string, string>>(
    Object.fromEntries(settings.map((s) => [s.key, s.value]))
  );

  const [selectedPageKey, setSelectedPageKey] = useState<string>(PAGE_KEYS[0]);
  const [langTab, setLangTab] = useState<"en" | "hi" | "mr">("en");
  const existingPage = pageContents.find((p) => p.pageKey === selectedPageKey);
  const [pageForm, setPageForm] = useState({
    titleEn: existingPage?.titleEn ?? "",
    titleHi: existingPage?.titleHi ?? "",
    titleMr: existingPage?.titleMr ?? "",
    bodyEn: existingPage?.bodyEn ?? "",
    bodyHi: existingPage?.bodyHi ?? "",
    bodyMr: existingPage?.bodyMr ?? "",
    seoTitle: existingPage?.seoTitle ?? "",
    seoDescription: existingPage?.seoDescription ?? "",
  });

  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [blogPdf, setBlogPdf] = useState<File | null>(null);

  function loadPageKey(key: string) {
    setSelectedPageKey(key);
    const found = pageContents.find((p) => p.pageKey === key);
    setPageForm({
      titleEn: found?.titleEn ?? "",
      titleHi: found?.titleHi ?? "",
      titleMr: found?.titleMr ?? "",
      bodyEn: found?.bodyEn ?? "",
      bodyHi: found?.bodyHi ?? "",
      bodyMr: found?.bodyMr ?? "",
      seoTitle: found?.seoTitle ?? "",
      seoDescription: found?.seoDescription ?? "",
    });
  }

  async function callCms(
    entity: string,
    action: "CREATE" | "UPSERT" | "DELETE" | "TOGGLE",
    payload?: Record<string, unknown>,
    id?: string
  ) {
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, action, payload: payload ?? form, id }),
    });
    const data = await res.json();
    setBusy(false);
    setMessage(data.success ? "CMS changes saved." : data.message || "Failed.");
    if (action === "CREATE") setForm({});
    router.refresh();
  }

  async function saveBlog() {
    const status = form.status ?? "PUBLISHED";
    if (!form.title?.trim()) {
      setMessage("Blog title is required.");
      return;
    }

    let scheduledAt: string | undefined;
    if (status === "SCHEDULED") {
      if (!form.scheduledAt) {
        setMessage("Please choose the schedule date and time.");
        return;
      }
      // datetime-local value ("YYYY-MM-DDTHH:mm") is interpreted as IST (+05:30).
      const when = new Date(`${form.scheduledAt}:00+05:30`);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
        setMessage("Schedule time must be in the future.");
        return;
      }
      scheduledAt = when.toISOString();
    }

    setBusy(true);
    setMessage(null);
    try {
      let pdfUrl: string | undefined;
      let pdfName: string | undefined;
      if (blogPdf) {
        const fd = new FormData();
        fd.append("uploadType", "BLOG_PDF");
        fd.append("file", blogPdf);
        const up = await fetch("/api/admin/cms", { method: "POST", body: fd });
        const upData = await up.json();
        if (!upData.success) {
          setMessage(upData.message || "PDF upload failed.");
          setBusy(false);
          return;
        }
        pdfUrl = upData.pdfUrl;
        pdfName = upData.pdfName;
      }

      const res = await fetch("/api/admin/cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "BLOG",
          action: "CREATE",
          payload: {
            title: form.title,
            excerpt: form.excerpt ?? "",
            content: form.content ?? "",
            status,
            scheduledAt,
            pdfUrl,
            pdfName,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(
          status === "SCHEDULED" && scheduledAt
            ? `Blog scheduled for ${formatIst(scheduledAt)}.`
            : "CMS changes saved."
        );
        setForm({});
        setBlogPdf(null);
        router.refresh();
      } else {
        // Keep the form filled so nothing is lost on a validation error.
        setMessage(data.message || "Failed.");
      }
    } catch {
      setMessage("Network error. Please try again.");
    }
    setBusy(false);
  }

  async function uploadTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!templateFile || !form.title) return;
    setBusy(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("uploadType", "TEMPLATE");
    fd.append("title", form.title);
    fd.append("versionLabel", form.versionLabel || "v1.0");
    fd.append("category", form.category || "MANUSCRIPT_TEMPLATE");
    fd.append("file", templateFile);
    const res = await fetch("/api/admin/cms", { method: "POST", body: fd });
    const data = await res.json();
    setBusy(false);
    setTemplateFile(null);
    setForm({});
    setMessage(
      data.success ? "Template uploaded to public storage." : data.message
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

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["PROFILE", "Journal Profile"],
            ["PAGES", "Pages & Policies (EN/HI/MR)"],
            ["INDEXING", "Indexing Partners"],
            ["TEMPLATES", "Templates & Forms"],
            ["ANNOUNCEMENT", "Announcements"],
            ["BLOG", "Blogs"],
            ["FAQ", "FAQs (EN/HI/MR)"],
          ] as [TabKey, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setForm({});
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === key
                ? "bg-navy text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-navy-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "PROFILE" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Owner Verification Notice:</strong> Ensure ISSN numbers
              and Impact Factor claims match official publisher registrations.
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {settings.map((s) => (
              <div key={s.key} className="space-y-1">
                <label className="block text-xs font-mono font-bold text-navy">
                  {s.key}
                </label>
                <input
                  type="text"
                  value={profileMap[s.key] ?? ""}
                  onChange={(e) =>
                    setProfileMap({ ...profileMap, [s.key]: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => callCms("PROFILE", "UPSERT", profileMap)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Journal Profile</span>
          </button>
        </div>
      )}

      {tab === "PAGES" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={selectedPageKey}
              onChange={(e) => loadPageKey(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white font-mono"
            >
              {PAGE_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <div className="flex gap-1.5">
              {(
                [
                  ["en", "English"],
                  ["hi", "हिंदी (Hindi)"],
                  ["mr", "मराठी (Marathi)"],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLangTab(code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    langTab === code
                      ? "bg-gold text-white"
                      : "bg-surface border border-slate-200 text-navy"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {langTab === "en" && (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="English Title *"
                value={pageForm.titleEn}
                onChange={(e) =>
                  setPageForm({ ...pageForm, titleEn: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={6}
                placeholder="English Body Content *"
                value={pageForm.bodyEn}
                onChange={(e) =>
                  setPageForm({ ...pageForm, bodyEn: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {langTab === "hi" && (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Hindi Title (शीर्षक)"
                value={pageForm.titleHi}
                onChange={(e) =>
                  setPageForm({ ...pageForm, titleHi: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={6}
                placeholder="Hindi Body Content (UTF-8 देवनागरी)"
                value={pageForm.bodyHi}
                onChange={(e) =>
                  setPageForm({ ...pageForm, bodyHi: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {langTab === "mr" && (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Marathi Title (शीर्षक)"
                value={pageForm.titleMr}
                onChange={(e) =>
                  setPageForm({ ...pageForm, titleMr: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                rows={6}
                placeholder="Marathi Body Content (UTF-8 देवनागरी)"
                value={pageForm.bodyMr}
                onChange={(e) =>
                  setPageForm({ ...pageForm, bodyMr: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <input
              type="text"
              placeholder="SEO Title (Optional)"
              value={pageForm.seoTitle}
              onChange={(e) =>
                setPageForm({ ...pageForm, seoTitle: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="SEO Meta Description (Optional)"
              value={pageForm.seoDescription}
              onChange={(e) =>
                setPageForm({ ...pageForm, seoDescription: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              callCms("PAGE_CONTENT", "UPSERT", {
                pageKey: selectedPageKey,
                ...pageForm,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save {selectedPageKey}</span>
          </button>
        </div>
      )}

      {tab === "INDEXING" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Partner Name (e.g., Google Scholar)"
              value={form.name ?? ""}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Badge Note (e.g., Open Repository)"
              value={form.badgeNote ?? ""}
              onChange={(e) => setForm({ ...form, badgeNote: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              placeholder="Verification URL (Optional)"
              value={form.profileUrl ?? ""}
              onChange={(e) => setForm({ ...form, profileUrl: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => callCms("INDEXING", "CREATE")}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2"
            >
              <Plus className="w-3.5 h-3.5" /> Add Partner
            </button>
          </div>
          <ul className="divide-y divide-slate-200 text-sm">
            {indexingPartners.map((p) => (
              <li key={p.id} className="py-3 flex items-center justify-between gap-4">
                <span>
                  <strong>{p.name}</strong> — {p.badgeNote || "Indexed"}{" "}
                  {p.profileUrl ? `(${p.profileUrl})` : ""}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => callCms("INDEXING", "TOGGLE", undefined, p.id)}
                    className="px-2.5 py-1 rounded text-xs font-semibold bg-navy-50 text-navy"
                  >
                    {p.isActive ? "Active" : "Hidden"}
                  </button>
                  <button
                    type="button"
                    onClick={() => callCms("INDEXING", "DELETE", undefined, p.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "TEMPLATES" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <form onSubmit={uploadTemplate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Template Title"
                value={form.title ?? ""}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Version (e.g., v1.1)"
                value={form.versionLabel ?? "v1.0"}
                onChange={(e) =>
                  setForm({ ...form, versionLabel: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={form.category ?? "MANUSCRIPT_TEMPLATE"}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="MANUSCRIPT_TEMPLATE">MANUSCRIPT_TEMPLATE</option>
                <option value="COPYRIGHT_FORM">COPYRIGHT_FORM</option>
                <option value="UNDERTAKING_FORM">UNDERTAKING_FORM</option>
                <option value="POLICY_DOC">POLICY_DOC</option>
              </select>
              <input
                type="file"
                accept=".doc,.docx,.pdf"
                required
                onChange={(e) => setTemplateFile(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Versioned Template
            </button>
          </form>

          <ul className="divide-y divide-slate-200 text-sm">
            {templates.map((t) => (
              <li key={t.id} className="py-3 flex items-center justify-between gap-4">
                <span>
                  <strong>{t.title}</strong> ({t.versionLabel} • {t.fileType} •{" "}
                  {t.category}) — {t.fileUrl}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => callCms("TEMPLATE", "TOGGLE", undefined, t.id)}
                    className="px-2.5 py-1 rounded text-xs font-semibold bg-navy-50 text-navy"
                  >
                    {t.isActive ? "Active" : "Archived"}
                  </button>
                  <button
                    type="button"
                    onClick={() => callCms("TEMPLATE", "DELETE", undefined, t.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "ANNOUNCEMENT" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Announcement text..."
              value={form.text ?? ""}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              title="Starts At"
              value={form.startsAt ?? ""}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              title="Ends At"
              value={form.endsAt ?? ""}
              onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => callCms("ANNOUNCEMENT", "CREATE")}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2"
          >
            <Plus className="w-3.5 h-3.5" /> Add Announcement
          </button>
          <ul className="divide-y divide-slate-200 text-sm">
            {announcements.map((a) => (
              <li key={a.id} className="py-3 flex items-center justify-between gap-4">
                <span>{a.text}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      callCms("ANNOUNCEMENT", "TOGGLE", undefined, a.id)
                    }
                    className="px-2.5 py-1 rounded text-xs font-semibold bg-navy-50 text-navy"
                  >
                    {a.isActive ? "Active" : "Inactive"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callCms("ANNOUNCEMENT", "DELETE", undefined, a.id)
                    }
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "BLOG" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              placeholder="Blog Title"
              value={form.title ?? ""}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.status ?? "PUBLISHED"}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SCHEDULED">SCHEDULED</option>
            </select>
          </div>

          {form.status === "SCHEDULED" && (
            <div className="rounded-lg border border-gold-100 bg-gold-50 p-3 space-y-1.5">
              <label
                htmlFor="blog-schedule-at"
                className="block text-xs font-semibold text-navy"
              >
                Schedule date &amp; time (IST)
              </label>
              <input
                id="blog-schedule-at"
                type="datetime-local"
                value={form.scheduledAt ?? ""}
                onChange={(e) =>
                  setForm({ ...form, scheduledAt: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              />
              <p className="text-xs text-slate-600">
                The post goes live automatically at this time
                {form.scheduledAt
                  ? ` (${formatIst(new Date(`${form.scheduledAt}:00+05:30`).toISOString())})`
                  : ""}
                . Time is in India Standard Time.
              </p>
            </div>
          )}

          <input
            type="text"
            placeholder="Short Excerpt"
            value={form.excerpt ?? ""}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea
            rows={8}
            placeholder="Full Content (plain text or HTML: <h2>, <p>, <ul><li>, <blockquote>)"
            value={form.content ?? ""}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="blog-pdf"
              className="block text-xs font-semibold text-navy"
            >
              Attach PDF (optional, max 10 MB)
            </label>
            <input
              id="blog-pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setBlogPdf(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-navy"
            />
            {blogPdf && (
              <p className="text-xs text-slate-500">
                Selected: {blogPdf.name} ({(blogPdf.size / 1024 / 1024).toFixed(2)} MB)
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={saveBlog}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />{" "}
            {form.status === "SCHEDULED" ? "Schedule Blog Post" : "Save Blog Post"}
          </button>
          <ul className="divide-y divide-slate-200 text-sm">
            {blogs.map((b) => {
              const dueScheduled =
                b.status === "SCHEDULED" &&
                !!b.scheduledAt &&
                new Date(b.scheduledAt).getTime() <= Date.now();
              const live = b.isPublished || dueScheduled;
              const pendingSchedule = b.status === "SCHEDULED" && !live;
              return (
                <li
                  key={b.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="space-y-0.5">
                    <span>
                      {b.title}{" "}
                      <span className="text-xs font-mono text-slate-500">
                        ({dueScheduled ? "PUBLISHED" : b.status})
                      </span>
                    </span>
                    {b.status === "SCHEDULED" && b.scheduledAt && (
                      <div className="text-xs text-gold-700">
                        {pendingSchedule ? "Goes live: " : "Went live: "}
                        {formatIst(b.scheduledAt)}
                      </div>
                    )}
                    {b.pdfUrl && (
                      <a
                        href={b.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-emeraldAction hover:underline"
                      >
                        <FileText className="w-3 h-3" />
                        {b.pdfName || "PDF attachment"}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => callCms("BLOG", "TOGGLE", undefined, b.id)}
                      className="px-2.5 py-1 rounded text-xs font-semibold bg-navy-50 text-navy"
                    >
                      {live
                        ? "Published"
                        : pendingSchedule
                          ? "Publish now"
                          : "Draft"}
                    </button>
                    <button
                      type="button"
                      onClick={() => callCms("BLOG", "DELETE", undefined, b.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {tab === "FAQ" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Category"
              value={form.category ?? ""}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Question (English) *"
              value={form.question ?? ""}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Answer (English) *"
            value={form.answer ?? ""}
            onChange={(e) => setForm({ ...form, answer: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Question (Hindi - Optional)"
              value={form.questionHi ?? ""}
              onChange={(e) => setForm({ ...form, questionHi: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Question (Marathi - Optional)"
              value={form.questionMr ?? ""}
              onChange={(e) => setForm({ ...form, questionMr: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => callCms("FAQ", "CREATE")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold px-4 py-2"
          >
            <Plus className="w-3.5 h-3.5" /> Add FAQ
          </button>
          <ul className="divide-y divide-slate-200 text-sm">
            {faqs.map((f) => (
              <li key={f.id} className="py-3 flex items-center justify-between gap-4">
                <span>
                  <strong>[{f.category}]</strong> {f.question}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => callCms("FAQ", "TOGGLE", undefined, f.id)}
                    className="px-2.5 py-1 rounded text-xs font-semibold bg-navy-50 text-navy"
                  >
                    {f.isVisible ? "Visible" : "Hidden"}
                  </button>
                  <button
                    type="button"
                    onClick={() => callCms("FAQ", "DELETE", undefined, f.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
