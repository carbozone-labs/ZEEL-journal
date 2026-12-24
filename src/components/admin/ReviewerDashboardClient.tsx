"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock, ShieldAlert, XCircle } from "lucide-react";

interface BlindedAssignment {
  id: string;
  roundNumber: number;
  invitationStatus: string;
  conflictDeclared: boolean;
  dueDate: string;
  status: string;
  recommendation: string | null;
  submission: {
    id: string;
    paperId: string;
    title: string;
    researchArea: string;
    language: string;
  };
}

export function ReviewerDashboardClient({
  assignments,
}: {
  assignments: BlindedAssignment[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noConflictMap, setNoConflictMap] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState<string | null>(null);

  const invitations = assignments.filter((a) => a.invitationStatus === "INVITED");
  const active = assignments.filter((a) => a.invitationStatus === "ACCEPTED");
  const completed = assignments.filter(
    (a) =>
      a.invitationStatus === "COMPLETED" || a.invitationStatus === "DECLINED"
  );

  async function respond(id: string, action: "ACCEPT" | "DECLINE") {
    const noConflict = Boolean(noConflictMap[id]);
    if (action === "ACCEPT" && !noConflict) {
      setMessage(
        "Please confirm that you have no Conflict of Interest before accepting."
      );
      return;
    }

    setBusyId(id);
    setMessage(null);
    const res = await fetch(`/api/reviewer/assignments/${id}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        conflictDeclared: action === "DECLINE" ? !noConflict : false,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    if (!data.success) {
      setMessage(data.message || "Unable to record response.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {message && (
        <div className="p-3.5 rounded-xl bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-serif font-bold text-navy flex items-center gap-2">
          <Clock className="w-5 h-5 text-gold" />
          <span>Pending Review Invitations ({invitations.length})</span>
        </h2>

        {invitations.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
            No pending review invitations.
          </div>
        ) : (
          <div className="space-y-3">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-gold-700">
                    {inv.submission.paperId} • Round {inv.roundNumber}
                  </span>
                  <span className="text-xs font-semibold text-slate-600">
                    Due: {inv.dueDate.slice(0, 10)}
                  </span>
                </div>
                <h3 className="text-base font-serif font-bold text-navy">
                  {inv.submission.title}
                </h3>
                <p className="text-xs text-slate-600">
                  {inv.submission.researchArea} | {inv.submission.language}
                </p>

                <label className="flex items-start gap-2 text-xs text-slate-700 bg-surface p-3 rounded-lg border border-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(noConflictMap[inv.id])}
                    onChange={(e) =>
                      setNoConflictMap({
                        ...noConflictMap,
                        [inv.id]: e.target.checked,
                      })
                    }
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="text-navy">
                      Conflict of Interest Declaration:
                    </strong>{" "}
                    I confirm I have no competing financial, institutional, or
                    personal interest regarding this double-blind manuscript.
                  </span>
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === inv.id}
                    onClick={() => respond(inv.id, "ACCEPT")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emeraldAction hover:bg-emeraldAction-700 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept &amp; Open Blinded Workspace</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inv.id}
                    onClick={() => respond(inv.id, "DECLINE")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-semibold"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Decline / Conflict</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-serif font-bold text-navy flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-emeraldAction" />
          <span>Active Double-Blind Reviews ({active.length})</span>
        </h2>

        {active.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500">
            No active accepted reviews.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {active.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-gold-700">
                      {a.submission.paperId} • Round {a.roundNumber}
                    </span>
                    <span className="text-slate-500">
                      Due {a.dueDate.slice(0, 10)}
                    </span>
                  </div>
                  <h3 className="text-sm font-serif font-bold text-navy mt-1">
                    {a.submission.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    {a.submission.researchArea} | {a.submission.language}
                  </p>
                </div>
                <Link
                  href={`/admin/reviews/${a.id}`}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-navy hover:bg-navy-600 text-white text-xs font-semibold"
                >
                  Open Review Workspace →
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {completed.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-serif font-bold text-navy">
            Past Reviews &amp; Declined Invitations ({completed.length})
          </h2>
          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
            {completed.map((c) => (
              <div
                key={c.id}
                className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-navy">
                    {c.submission.paperId} (R{c.roundNumber})
                  </span>{" "}
                  — <span className="text-slate-700">{c.submission.title}</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full font-semibold bg-surface border border-slate-200 text-navy">
                  {c.invitationStatus}
                  {c.recommendation ? ` • ${c.recommendation}` : ""}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
