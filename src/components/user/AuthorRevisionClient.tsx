"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";

export function AuthorRevisionClient({
  submissionId,
  nextRound,
}: {
  submissionId: string;
  nextRound: number;
}) {
  const router = useRouter();
  const [revisedFile, setRevisedFile] = useState<File | null>(null);
  const [responseFile, setResponseFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!revisedFile) {
      setMessage("Please attach your revised manuscript (.doc or .docx).");
      return;
    }

    setBusy(true);
    setMessage(null);
    const fd = new FormData();
    fd.append("revisedManuscript", revisedFile);
    if (responseFile) {
      fd.append("responseToReviewers", responseFile);
    }

    const res = await fetch(`/api/user/submissions/${submissionId}/revise`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    setBusy(false);

    if (!data.success) {
      setMessage(data.message || "Failed to upload revision.");
      return;
    }

    setMessage(data.message);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="liquid-glass rounded-2xl border border-gold-100 p-6 space-y-4"
    >
      <h2 className="text-lg font-serif font-bold text-navy">
        Submit Round {nextRound} Revision
      </h2>
      <p className="text-xs text-slate-600">
        Upload your revised manuscript (.doc/.docx) and an optional Response to
        Reviewers document (.pdf/.doc/.docx). A blinded copy will be generated
        automatically for peer review.
      </p>

      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-xs font-medium">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Revised Manuscript (.doc / .docx) *
          </label>
          <input
            type="file"
            accept=".doc,.docx"
            required
            onChange={(e) => setRevisedFile(e.target.files?.[0] ?? null)}
            className="text-xs w-full"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-navy mb-1">
            Response to Reviewers (.pdf / .doc / .docx)
          </label>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={(e) => setResponseFile(e.target.files?.[0] ?? null)}
            className="text-xs w-full"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
      >
        <Upload className="w-4 h-4" />
        <span>{busy ? "Uploading..." : `Submit Round ${nextRound} Revision`}</span>
      </button>
    </form>
  );
}
