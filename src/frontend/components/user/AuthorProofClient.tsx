"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, MessageSquareWarning } from "lucide-react";

export function AuthorProofClient({
  submissionId,
  paperId,
  authorProofApproved,
  authorProofNotes,
}: {
  submissionId: string;
  paperId: string;
  authorProofApproved: boolean;
  authorProofNotes: string | null;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(authorProofNotes ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function respond(action: "APPROVE" | "REQUEST_CORRECTIONS") {
    if (action === "REQUEST_CORRECTIONS" && !notes.trim()) {
      setMessage("Please describe the required corrections in the notes box.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const res = await fetch(
      `/api/user/submissions/${submissionId}/galley-proof`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes }),
      }
    );
    const data = await res.json();
    setBusy(false);
    setMessage(data.message);
    router.refresh();
  }

  return (
    <div className="liquid-glass rounded-2xl border border-emeraldAction-100 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-serif font-bold text-navy">
          Galley Proof Review ({paperId})
        </h2>
        {authorProofApproved && (
          <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-emeraldAction text-white">
            Proof Approved
          </span>
        )}
      </div>

      <p className="text-xs text-slate-600">
        Please download and inspect the typeset Galley Proof PDF carefully for
        author names, affiliations, formulas, and references.
      </p>

      <a
        href={`/api/user/submissions/${submissionId}/galley-proof`}
        className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-navy text-white text-xs font-semibold"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Download Galley Proof PDF</span>
      </a>

      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-xs font-medium">
          {message}
        </div>
      )}

      {!authorProofApproved && (
        <div className="space-y-3 pt-2 border-t border-slate-200/70">
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes or specific correction requests (page/line)..."
            className="w-full rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => respond("APPROVE")}
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emeraldAction text-white text-xs font-semibold"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Approve Galley Proof</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => respond("REQUEST_CORRECTIONS")}
              className="liquid-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-amber-400 bg-amber-50 text-amber-800 text-xs font-semibold"
            >
              <MessageSquareWarning className="w-3.5 h-3.5" />
              <span>Request Proof Corrections</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
