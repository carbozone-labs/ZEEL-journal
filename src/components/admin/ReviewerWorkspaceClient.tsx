"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, Send, ShieldCheck } from "lucide-react";

interface WorkspaceProps {
  assignment: {
    id: string;
    roundNumber: number;
    invitationStatus: string;
    dueDate: string;
    status: string;
    recommendation: string | null;
    commentsForAuthor: string | null;
    confidentialCommentsForEditor: string | null;
    scores: {
      originality?: number;
      methodology?: number;
      clarity?: number;
      relevance?: number;
      overall?: number;
    } | null;
  };
  submission: {
    paperId: string;
    title: string;
    researchArea: string;
    language: string;
    currentRound: number;
  };
  blindedFiles: {
    id: string;
    roundNumber: number;
    safeDownloadName: string;
  }[];
}

export function ReviewerWorkspaceClient({
  assignment,
  submission,
  blindedFiles,
}: WorkspaceProps) {
  const router = useRouter();
  const [scores, setScores] = useState({
    originality: assignment.scores?.originality ?? 4,
    methodology: assignment.scores?.methodology ?? 4,
    clarity: assignment.scores?.clarity ?? 4,
    relevance: assignment.scores?.relevance ?? 4,
    overall: assignment.scores?.overall ?? 4,
  });
  const [recommendation, setRecommendation] = useState(
    assignment.recommendation ?? "ACCEPT"
  );
  const [commentsForAuthor, setCommentsForAuthor] = useState(
    assignment.commentsForAuthor ?? ""
  );
  const [confidentialComments, setConfidentialComments] = useState(
    assignment.confidentialCommentsForEditor ?? ""
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);

    const res = await fetch(
      `/api/reviewer/assignments/${assignment.id}/submit`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scores,
          recommendation,
          commentsForAuthor,
          confidentialCommentsForEditor: confidentialComments,
        }),
      }
    );
    const data = await res.json();
    setBusy(false);

    if (!data.success) {
      setMessage(data.message || "Failed to submit review.");
      return;
    }

    setMessage("Double-blind peer review submitted successfully.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <Link
        href="/admin/reviews"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:text-gold-700"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Review Portal</span>
      </Link>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-bold text-gold-700">
            {submission.paperId} • Round {assignment.roundNumber}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emeraldAction-50 text-emeraldAction-700">
            <ShieldCheck className="w-3.5 h-3.5" />
            Double-Blind Protected
          </span>
        </div>

        <h1 className="text-xl font-serif font-bold text-navy">
          {submission.title}
        </h1>
        <p className="text-xs text-slate-600">
          {submission.researchArea} | {submission.language} | Due:{" "}
          {assignment.dueDate.slice(0, 10)}
        </p>

        <div className="pt-2 flex flex-wrap gap-2">
          {blindedFiles.length === 0 ? (
            <p className="text-xs text-amber-700">
              No blinded manuscript file available for this round yet.
            </p>
          ) : (
            blindedFiles.map((f) => (
              <a
                key={f.id}
                href={`/api/admin/files?fileId=${encodeURIComponent(f.id)}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download {f.safeDownloadName}</span>
              </a>
            ))
          )}
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5"
      >
        <h2 className="text-base font-serif font-bold text-navy">
          Structured Peer-Review Rubric (1 = Poor, 5 = Excellent)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {(
            [
              ["originality", "Originality"],
              ["methodology", "Methodology"],
              ["clarity", "Clarity & Style"],
              ["relevance", "Relevance"],
              ["overall", "Overall Quality"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <label className="block text-xs font-semibold text-navy">
                {label}
              </label>
              <select
                value={scores[key]}
                onChange={(e) =>
                  setScores({ ...scores, [key]: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Editorial Recommendation
          </label>
          <select
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ACCEPT">ACCEPT</option>
            <option value="MINOR_REVISION">MINOR_REVISION</option>
            <option value="MAJOR_REVISION">MAJOR_REVISION</option>
            <option value="REJECT">REJECT</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Comments for Author (Anonymized — shared with author)
          </label>
          <textarea
            rows={5}
            required
            minLength={20}
            value={commentsForAuthor}
            onChange={(e) => setCommentsForAuthor(e.target.value)}
            placeholder="Provide constructive, anonymized feedback on methodology, findings, and presentation..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Confidential Comments for Editor (Never shared with author)
          </label>
          <textarea
            rows={3}
            value={confidentialComments}
            onChange={(e) => setConfidentialComments(e.target.value)}
            placeholder="Optional confidential remarks for the Handling Editor..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{busy ? "Submitting..." : "Submit Blinded Review"}</span>
        </button>
      </form>
    </div>
  );
}
