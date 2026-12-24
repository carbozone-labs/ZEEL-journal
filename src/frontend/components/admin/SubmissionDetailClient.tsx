"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Award, CheckCircle2, Download, FileCode, Gavel, Shield, Upload } from "lucide-react";
import type { UserRole } from "@prisma/client";

interface IssueOption {
  id: string;
  label: string;
}

interface ReviewerOption {
  id: string;
  fullName: string;
  email: string;
  specialization: string | null;
  expertiseKeywords: string[];
}

interface EditorOption {
  id: string;
  fullName: string;
  role: UserRole;
}

interface SubmissionDetailProps {
  userRole: UserRole;
  publishedArticleId: string | null;
  submission: {
    id: string;
    paperId: string;
    registrationId: string;
    handlingEditorId: string | null;
    currentRound: number;
    title: string;
    researchArea: string;
    language: string;
    status: string;
    galleyProofUrl?: string | null;
    authorProofApproved?: boolean;
    authorProofNotes?: string | null;
    manuscriptFileUrl: string;
    plagiarismReportUrl: string | null;
    aiReportUrl: string | null;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string;
    country: string;
    pincode: string;
    authors: {
      id: string;
      authorOrder: number;
      isCorresponding: boolean;
      fullName: string;
      designation: string;
      institution: string;
      email: string;
      mobile: string;
    }[];
    files: {
      id: string;
      roundNumber: number;
      fileCategory: string;
      safeDownloadName: string;
      uploadedByRole: string;
      uploadedAt: string;
    }[];
    reviews: {
      id: string;
      roundNumber: number;
      invitationStatus: string;
      conflictDeclared: boolean;
      dueDate: string;
      status: string;
      recommendation: string | null;
      comments: string | null;
      commentsForAuthor: string | null;
      confidentialCommentsForEditor: string | null;
      scores: Record<string, number> | null;
      reviewer: { fullName: string; email: string };
    }[];
    decisions: {
      id: string;
      roundNumber: number;
      decision: string;
      decisionLetter: string;
      revisionDueDate: string | null;
      decidedAt: string;
      decidedByName: string;
    }[];
    notes: {
      id: string;
      visibility: string;
      message: string;
      createdAt: string;
      authorName: string;
    }[];
    payment: {
      currency: "INR" | "USD";
      amount: string;
      transactionRef: string | null;
      paymentStatus: string;
      copyrightFormReceived: boolean;
      undertakingFormReceived: boolean;
    } | null;
  };
  reviewers: ReviewerOption[];
  editors: EditorOption[];
  issues: IssueOption[];
}

export function SubmissionDetailClient({
  userRole,
  publishedArticleId,
  submission,
  reviewers,
  editors,
  issues,
}: SubmissionDetailProps) {
  const router = useRouter();
  const isEditor = userRole !== "REVIEWER";

  const [message, setMessage] = useState<string | null>(null);
  const [handlingEditorId, setHandlingEditorId] = useState(
    submission.handlingEditorId ?? editors[0]?.id ?? ""
  );
  const [screeningNote, setScreeningNote] = useState("");
  const [noteVisibility, setNoteVisibility] = useState<
    "INTERNAL_ONLY" | "AUTHOR_VISIBLE"
  >("INTERNAL_ONLY");

  const [expertiseFilter, setExpertiseFilter] = useState("");
  const filteredReviewers = reviewers.filter((r) => {
    if (!expertiseFilter.trim()) return true;
    const q = expertiseFilter.toLowerCase();
    return (
      r.fullName.toLowerCase().includes(q) ||
      (r.specialization || "").toLowerCase().includes(q) ||
      r.expertiseKeywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const [selectedReviewer, setSelectedReviewer] = useState(
    reviewers[0]?.id ?? ""
  );
  const [inviteRound, setInviteRound] = useState(
    String(submission.currentRound)
  );
  const [inviteDueDate, setInviteDueDate] = useState(
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );

  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionType, setDecisionType] = useState("MINOR_REVISION");
  const [decisionLetter, setDecisionLetter] = useState("");
  const [revisionDueDate, setRevisionDueDate] = useState("");

  const [blindedFile, setBlindedFile] = useState<File | null>(null);

  const [newStatus, setNewStatus] = useState(submission.status);
  const [statusRemarks, setStatusRemarks] = useState("");

  const [currency, setCurrency] = useState<"INR" | "USD">(
    submission.payment?.currency ??
      (submission.country.toLowerCase() === "india" ? "INR" : "USD")
  );
  const [amount, setAmount] = useState(
    submission.payment?.amount ??
      (submission.country.toLowerCase() === "india" ? "900.00" : "14.00")
  );
  const [transactionRef, setTransactionRef] = useState(
    submission.payment?.transactionRef ?? ""
  );
  const [paymentStatus, setPaymentStatus] = useState<string>(
    submission.payment?.paymentStatus ?? "PENDING"
  );
  const [copyrightOk, setCopyrightOk] = useState(
    submission.payment?.copyrightFormReceived ?? false
  );
  const [undertakingOk, setUndertakingOk] = useState(
    submission.payment?.undertakingFormReceived ?? false
  );

  const [publishOpen, setPublishOpen] = useState(false);
  const [targetIssueId, setTargetIssueId] = useState(issues[0]?.id ?? "");
  const [serialNumber, setSerialNumber] = useState("1");
  const [finalAbstract, setFinalAbstract] = useState("");
  const [keywords, setKeywords] = useState("");
  const [pageRange, setPageRange] = useState("1–10");
  const [doi, setDoi] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [adminOverride, setAdminOverride] = useState(false);
  const [busy, setBusy] = useState(false);

  const canUnlockPublish =
    submission.status === "ACCEPTED" &&
    submission.payment?.paymentStatus === "VERIFIED" &&
    submission.payment.copyrightFormReceived &&
    submission.payment.undertakingFormReceived;

  async function saveScreening(status?: "SCREENING" | "UNDER_REVIEW" | "REJECTED") {
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/screening`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handlingEditorId,
          status,
          note: screeningNote,
          noteVisibility,
        }),
      }
    );
    const data = await res.json();
    setBusy(false);
    setMessage(data.success ? "Screening & handling editor saved." : data.message);
    setScreeningNote("");
    router.refresh();
  }

  async function uploadManualBlindedCopy(e: React.FormEvent) {
    e.preventDefault();
    if (!blindedFile) return;
    setBusy(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("file", blindedFile);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/blinded-copy`,
      { method: "POST", body: fd }
    );
    const data = await res.json();
    setBusy(false);
    setMessage(
      data.success ? "Blinded review copy uploaded." : data.message
    );
    setBlindedFile(null);
    router.refresh();
  }

  async function assignReviewer() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/assign`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewerId: selectedReviewer,
          roundNumber: Number(inviteRound),
          dueDate: inviteDueDate,
        }),
      }
    );
    const data = await res.json();
    setMessage(data.success ? "Reviewer invitation sent." : data.message);
    setBusy(false);
    router.refresh();
  }

  async function issueDecision(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/decision`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision: decisionType,
          decisionLetter,
          revisionDueDate,
        }),
      }
    );
    const data = await res.json();
    setBusy(false);
    if (data.success) {
      setDecisionOpen(false);
      setDecisionLetter("");
      setMessage(`Decision ${data.decision} issued & author notified.`);
      router.refresh();
    } else {
      setMessage(data.message || "Failed to issue decision.");
    }
  }

  async function updateStatus() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, remarks: statusRemarks }),
      }
    );
    const data = await res.json();
    setMessage(
      data.success
        ? `Status updated to ${newStatus} and author notified.`
        : data.message
    );
    setBusy(false);
    router.refresh();
  }

  async function uploadGalleyProof(e: React.FormEvent) {
    e.preventDefault();
    if (!proofFile) return;
    setBusy(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("proofFile", proofFile);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/galley-proof`,
      { method: "POST", body: fd }
    );
    const data = await res.json();
    setBusy(false);
    setMessage(data.message || "Galley proof uploaded.");
    setProofFile(null);
    router.refresh();
  }

  async function savePayment() {
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/admin/submissions/${submission.id}/payment`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency,
          amount: Number(amount),
          transactionRef,
          paymentStatus,
          copyrightFormReceived: copyrightOk,
          undertakingFormReceived: undertakingOk,
        }),
      }
    );
    const data = await res.json();
    setMessage(data.success ? "APC & form verification saved." : data.message);
    setBusy(false);
    router.refresh();
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!pdfFile) {
      setMessage("Please attach the final typeset PDF.");
      return;
    }
    setBusy(true);
    setMessage(null);

    const formData = new FormData();
    formData.append(
      "payload",
      JSON.stringify({
        issueId: targetIssueId,
        serialNumber: Number(serialNumber),
        abstract: finalAbstract,
        keywords,
        pageRange,
        doi,
      })
    );
    formData.append("pdfFile", pdfFile);
    if (adminOverride) {
      formData.append("adminOverride", "true");
    }

    const res = await fetch(
      `/api/admin/submissions/${submission.id}/publish`,
      {
        method: "POST",
        body: formData,
      }
    );
    const data = await res.json();
    setBusy(false);
    if (data.success) {
      setPublishOpen(false);
      setMessage(`Article ${data.paperId} published successfully!`);
      router.refresh();
    } else {
      setMessage(data.message || "Publish failed.");
    }
  }

  const [tab, setTab] = useState(
    ["ACCEPTED", "PUBLISHED"].includes(submission.status)
      ? 3
      : ["UNDER_REVIEW", "REVISION_REQUIRED", "REVISION_SUBMITTED"].includes(submission.status)
        ? 2
        : 1
  );
  // Sections are hidden, not unmounted, so typed values survive a tab switch.
  const show = (t: number) => (!isEditor || tab === t ? "" : "hidden");
  const steps = [
    { id: 1, name: "1. Check paper", help: "Download the manuscript, check author details, then press Move to Peer Review." },
    { id: 2, name: "2. Review", help: "Invite a reviewer. After the feedback arrives, press Issue Decision at the top." },
    { id: 3, name: "3. Payment & publish", help: "Verify payment and both forms, then publish to an issue." },
  ];

  async function addReviewer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...values, role: "REVIEWER" }),
    });
    const data = await res.json();
    // Reload so the new reviewer shows up and is selected in the dropdown.
    if (data.success) window.location.reload();
    else setMessage(data.message || "Could not add reviewer.");
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="p-3.5 rounded-lg bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-bold text-gold-700">
              {submission.paperId} • {submission.registrationId} • Round{" "}
              {submission.currentRound}
            </span>
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-navy mt-1">
              {submission.title}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              {submission.researchArea} | {submission.language}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-navy text-gold">
              {submission.status}
            </span>
            {isEditor && (
              <button
                type="button"
                onClick={() => setDecisionOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold hover:bg-gold-600 text-white text-xs font-semibold"
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>Issue Decision</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <a
            href={`/api/admin/files?submissionId=${submission.id}&key=${encodeURIComponent(submission.manuscriptFileUrl)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy-600"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Original Manuscript</span>
          </a>
          {submission.plagiarismReportUrl && (
            <a
              href={`/api/admin/files?submissionId=${submission.id}&key=${encodeURIComponent(submission.plagiarismReportUrl)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Plagiarism Report</span>
            </a>
          )}
          {submission.aiReportUrl && (
            <a
              href={`/api/admin/files?submissionId=${submission.id}&key=${encodeURIComponent(submission.aiReportUrl)}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-navy text-xs font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>AI Check Report</span>
            </a>
          )}
        </div>

        {submission.files.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Versioned &amp; Blinded Files ({submission.files.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {submission.files.map((f) => (
                <a
                  key={f.id}
                  href={`/api/admin/files?fileId=${encodeURIComponent(f.id)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-slate-200 text-xs font-medium text-navy hover:bg-slate-100"
                >
                  <Download className="w-3 h-3 text-emeraldAction" />
                  <span>
                    R{f.roundNumber} • {f.fileCategory} ({f.safeDownloadName})
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        {isEditor && submission.status === "PUBLISHED" && publishedArticleId && (
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
            <a
              href={`/api/admin/articles/${encodeURIComponent(publishedArticleId)}/certificate?authorOrder=1`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gold text-white text-xs font-semibold hover:bg-gold-600"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Download Certificate (Author 1)</span>
            </a>
            <a
              href={`/api/admin/articles/${encodeURIComponent(publishedArticleId)}/export?format=zenodo`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-surface text-navy text-xs font-semibold hover:bg-slate-100"
            >
              <FileCode className="w-3.5 h-3.5 text-emeraldAction" />
              <span>Export Zenodo JSON</span>
            </a>
            <a
              href={`/api/admin/articles/${encodeURIComponent(publishedArticleId)}/export?format=crossref`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-surface text-navy text-xs font-semibold hover:bg-slate-100"
            >
              <FileCode className="w-3.5 h-3.5 text-emeraldAction" />
              <span>Export Crossref XML</span>
            </a>
            <a
              href={`/api/admin/articles/${encodeURIComponent(publishedArticleId)}/export?format=bibtex`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-surface text-navy text-xs font-semibold hover:bg-slate-100"
            >
              <FileCode className="w-3.5 h-3.5 text-emeraldAction" />
              <span>Export BibTeX</span>
            </a>
          </div>
        )}
      </div>

      {isEditor && (
        <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {steps.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={tab === s.id}
                onClick={() => setTab(s.id)}
                className={`rounded-lg px-4 py-3 text-sm font-semibold ${tab === s.id ? "bg-navy text-white" : "bg-surface text-navy"}`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <p className="text-sm text-slate-600 px-1">{steps[tab - 1].help}</p>
        </div>
      )}

      {isEditor && (
        <div className={`bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3 ${show(1)}`}>
          <h2 className="text-base font-serif font-bold text-navy">
            Authors &amp; Communication Address (Editor-Only)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {submission.authors.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-lg bg-surface border border-slate-200 text-xs space-y-0.5"
              >
                <p className="font-bold text-navy">
                  {a.authorOrder}. {a.fullName}{" "}
                  {a.isCorresponding && (
                    <span className="text-gold-700">(Corresponding)</span>
                  )}
                </p>
                <p className="text-slate-600">
                  {a.designation}, {a.institution}
                </p>
                <p className="text-slate-600">
                  {a.email} | {a.mobile}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-600 pt-1">
            <strong>Address:</strong> {submission.addressLine1}
            {submission.addressLine2 ? `, ${submission.addressLine2}` : ""},{" "}
            {submission.city}, {submission.state}, {submission.country} —{" "}
            {submission.pincode}
          </p>
        </div>
      )}

      {isEditor && (
        <div className="space-y-6">
          <div className={`bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 ${show(1)}`}>
            <h2 className="text-base font-serif font-bold text-navy flex items-center gap-2">
              <Shield className="w-4 h-4 text-gold" />
              <span>Initial Screening &amp; Handling Editor</span>
            </h2>
            <select
              value={handlingEditorId}
              onChange={(e) => setHandlingEditorId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {editors.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.fullName} ({ed.role})
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              value={screeningNote}
              onChange={(e) => setScreeningNote(e.target.value)}
              placeholder="Screening / editorial note (optional)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={noteVisibility}
                onChange={(e) =>
                  setNoteVisibility(
                    e.target.value as "INTERNAL_ONLY" | "AUTHOR_VISIBLE"
                  )
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="INTERNAL_ONLY">Internal Note Only</option>
                <option value="AUTHOR_VISIBLE">Author Visible Note</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => saveScreening("SCREENING")}
                className="px-3.5 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold"
              >
                Save Screening
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => saveScreening("UNDER_REVIEW")}
                className="px-3.5 py-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
              >
                Move to Peer Review
              </button>
            </div>

            <form
              onSubmit={uploadManualBlindedCopy}
              className="pt-3 border-t border-slate-200 space-y-2"
            >
              <label className="block text-xs font-semibold text-navy">
                Upload Manually Redacted Blinded Copy (Round {submission.currentRound})
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept=".doc,.docx,.pdf"
                  onChange={(e) => setBlindedFile(e.target.files?.[0] ?? null)}
                  className="text-xs flex-1"
                />
                <button
                  type="submit"
                  disabled={busy || !blindedFile}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-surface text-xs font-semibold text-navy"
                >
                  Upload Blinded
                </button>
              </div>
            </form>
          </div>

          <div className={`bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3 ${show(2)}`}>
            <h2 className="text-base font-serif font-bold text-navy">
              Editorial Decisions &amp; Notes History
            </h2>
            {submission.decisions.length === 0 ? (
              <p className="text-xs text-slate-500">No formal decisions issued yet.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {submission.decisions.map((d) => (
                  <div
                    key={d.id}
                    className="p-3 rounded-lg bg-surface border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex justify-between font-bold text-navy">
                      <span>
                        Round {d.roundNumber} • {d.decision}
                      </span>
                      <span className="text-slate-500">
                        {d.decidedAt.slice(0, 10)}
                      </span>
                    </div>
                    <p className="text-slate-700">{d.decisionLetter}</p>
                    <p className="text-[11px] text-slate-500">
                      By {d.decidedByName}
                      {d.revisionDueDate
                        ? ` • Revision Due: ${d.revisionDueDate.slice(0, 10)}`
                        : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="space-y-6">
        <div className={`bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 ${show(2)}`}>
          <h2 className="text-base font-serif font-bold text-navy">
            Reviewer Invitations &amp; Multi-Round Feedback
          </h2>
          {isEditor && (
            <details open={reviewers.length === 0} className="rounded-lg border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm font-semibold text-navy">
                {reviewers.length === 0 ? "No reviewers yet. Add one first" : "Add a new reviewer"}
              </summary>
              <form onSubmit={addReviewer} className="mt-3 grid gap-2 sm:grid-cols-2 text-sm">
                <input name="fullName" required minLength={2} placeholder="Reviewer name" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input name="email" type="email" required placeholder="Reviewer email" className="rounded-lg border border-slate-300 px-3 py-2" />
                <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Login password (min 8)" className="rounded-lg border border-slate-300 px-3 py-2" />
                <button type="submit" className="rounded-lg bg-navy text-white font-semibold px-4 py-2">Add reviewer</button>
              </form>
            </details>
          )}

          {isEditor && (
            <div className="space-y-2.5 p-3 rounded-lg bg-surface border border-slate-200">
              <input
                type="text"
                placeholder="Filter reviewers by expertise or name..."
                value={expertiseFilter}
                onChange={(e) => setExpertiseFilter(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={selectedReviewer}
                  onChange={(e) => setSelectedReviewer(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                >
                  {filteredReviewers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} ({r.specialization ?? r.email})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={inviteRound}
                  onChange={(e) => setInviteRound(e.target.value)}
                  title="Review Round"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={inviteDueDate}
                  onChange={(e) => setInviteDueDate(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
                <button
                  type="button"
                  disabled={busy || !selectedReviewer}
                  onClick={assignReviewer}
                  className="px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy-600"
                >
                  Send Invitation
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {submission.reviews.length === 0 ? (
              <p className="text-xs text-slate-500">No reviewers invited yet.</p>
            ) : (
              submission.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-3 rounded-lg bg-surface border border-slate-200 text-xs space-y-1"
                >
                  <div className="flex justify-between font-semibold text-navy">
                    <span>
                      R{rev.roundNumber} • {rev.reviewer.fullName}
                    </span>
                    <span>
                      {rev.invitationStatus}
                      {rev.recommendation ? ` • ${rev.recommendation}` : ""}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Due: {rev.dueDate.slice(0, 10)}
                    {rev.conflictDeclared ? " • CONFLICT DECLARED" : ""}
                  </p>
                  {rev.commentsForAuthor && (
                    <p className="text-slate-700">
                      <strong>For Author:</strong> {rev.commentsForAuthor}
                    </p>
                  )}
                  {rev.confidentialCommentsForEditor && (
                    <p className="text-amber-800 bg-amber-50 p-2 rounded">
                      <strong>Confidential (Editor):</strong>{" "}
                      {rev.confidentialCommentsForEditor}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {isEditor && (
          <div className={`space-y-6 ${show(3)}`}>
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h2 className="text-base font-serif font-bold text-navy">
                APC Payment &amp; Forms Verification
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={currency}
                  onChange={(e) => {
                    const c = e.target.value as "INR" | "USD";
                    setCurrency(c);
                    setAmount(c === "INR" ? "900.00" : "14.00");
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="INR">INR (₹900)</option>
                  <option value="USD">USD ($14)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="Transaction / UTR Reference ID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="PENDING">Payment PENDING</option>
                <option value="VERIFIED">Payment VERIFIED</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={copyrightOk}
                  onChange={(e) => setCopyrightOk(e.target.checked)}
                />
                <span>Copyright Form Received</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={undertakingOk}
                  onChange={(e) => setUndertakingOk(e.target.checked)}
                />
                <span>Author Undertaking Form Received</span>
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={savePayment}
                  className="px-4 py-2 rounded-lg bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
                >
                  Save Verification
                </button>
                <button
                  type="button"
                  disabled={!canUnlockPublish}
                  onClick={() => setPublishOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gold hover:bg-gold-600 disabled:opacity-40 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>One-Click Publish to Issue</span>
                </button>
              </div>

              {submission.status === "ACCEPTED" && (
                <form
                  onSubmit={uploadGalleyProof}
                  className="pt-3 border-t border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-navy">
                      Galley Proofing (.pdf)
                    </span>
                    <span
                      className={
                        submission.authorProofApproved
                          ? "text-emeraldAction font-bold"
                          : "text-amber-700 font-semibold"
                      }
                    >
                      {submission.authorProofApproved
                        ? "Author Approved"
                        : submission.galleyProofUrl
                          ? "Awaiting Author Approval"
                          : "Not Sent"}
                    </span>
                  </div>
                  {submission.authorProofNotes && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded">
                      Author Notes: {submission.authorProofNotes}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) =>
                        setProofFile(e.target.files?.[0] ?? null)
                      }
                      className="text-xs flex-1"
                    />
                    <button
                      type="submit"
                      disabled={busy || !proofFile}
                      className="px-3 py-1.5 rounded-lg bg-navy text-white text-xs font-semibold"
                    >
                      Send Galley Proof
                    </button>
                  </div>
                </form>
              )}
            </div>
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-slate-600">
                Advanced: change status manually
              </summary>
              <div className="mt-3">
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h2 className="text-base font-serif font-bold text-navy">
                Quick Editorial Status Override
              </h2>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {[
                  "SUBMITTED",
                  "SCREENING",
                  "UNDER_REVIEW",
                  "REVISION_REQUIRED",
                  "REVISION_SUBMITTED",
                  "ACCEPTED",
                  "REJECTED",
                  "PUBLISHED",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                value={statusRemarks}
                onChange={(e) => setStatusRemarks(e.target.value)}
                placeholder="Remarks sent to corresponding author (optional)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={busy}
                onClick={updateStatus}
                className="px-4 py-2 rounded-lg bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
              >
                Update Status &amp; Notify Author
              </button>
            </div>
              </div>
            </details>
          </div>
        )}
      </div>

      {decisionOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={issueDecision}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-xl font-serif font-bold text-navy">
              Issue Editorial Decision (Round {submission.currentRound})
            </h2>
            <select
              value={decisionType}
              onChange={(e) => setDecisionType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="MINOR_REVISION">MINOR_REVISION</option>
              <option value="MAJOR_REVISION">MAJOR_REVISION</option>
              <option value="ACCEPT">ACCEPT</option>
              <option value="REJECT">REJECT</option>
              <option value="MOVE_TO_REVIEW">MOVE_TO_REVIEW</option>
            </select>
            {(decisionType === "MINOR_REVISION" ||
              decisionType === "MAJOR_REVISION") && (
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  Revision Deadline (Optional)
                </label>
                <input
                  type="date"
                  value={revisionDueDate}
                  onChange={(e) => setRevisionDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <textarea
              rows={5}
              required
              minLength={10}
              value={decisionLetter}
              onChange={(e) => setDecisionLetter(e.target.value)}
              placeholder="Enter anonymized decision letter for the corresponding author..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecisionOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
              >
                {busy ? "Issuing..." : "Confirm & Notify Author"}
              </button>
            </div>
          </form>
        </div>
      )}

      {publishOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublish}
            className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-xl font-serif font-bold text-navy">
              Publish Article: {submission.paperId}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={targetIssueId}
                onChange={(e) => setTargetIssueId(e.target.value)}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {issues.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={1}
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                placeholder="Serial Number"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={4}
              required
              value={finalAbstract}
              onChange={(e) => setFinalAbstract(e.target.value)}
              placeholder="Final Abstract (UTF-8)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="Keywords (comma-separated)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="Page Range"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder="DOI"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Final Typeset Public PDF (.pdf)
              </label>
              <input
                type="file"
                accept=".pdf,application/pdf"
                required
                onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
            </div>
            {!submission.authorProofApproved && (
              <label className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 p-2.5 rounded-lg">
                <input
                  type="checkbox"
                  checked={adminOverride}
                  onChange={(e) => setAdminOverride(e.target.checked)}
                />
                <span>
                  Editorial Override: Publish without Author Galley Proof
                  approval (logged in AuditLog)
                </span>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{busy ? "Publishing..." : "Publish Article"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
