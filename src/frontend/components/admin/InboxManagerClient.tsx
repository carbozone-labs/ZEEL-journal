"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";

interface InquiryItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  adminReply: string | null;
  createdAt: string;
}

export function InboxManagerClient({
  inquiries,
}: {
  inquiries: InquiryItem[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState("ALL");
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const visible = inquiries.filter((i) =>
    filter === "ALL" ? true : i.status === filter
  );

  async function updateInquiry(
    id: string,
    status: string,
    sendEmail: boolean
  ) {
    setBusyId(id);
    setMessage(null);
    const res = await fetch("/api/admin/inbox", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        status,
        adminReply: replyText[id] || undefined,
        sendEmail,
      }),
    });
    const data = await res.json();
    setBusyId(null);
    setMessage(
      data.success
        ? sendEmail
          ? `Reply saved${data.emailDispatched ? " & emailed via Resend." : " (email not dispatched — check Resend config)."}`
          : `Inquiry marked ${status}.`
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

      <div className="flex flex-wrap gap-2">
        {["ALL", "NEW", "IN_PROGRESS", "RESOLVED", "ARCHIVED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold ${
              filter === st
                ? "bg-navy text-white"
                : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No contact inquiries in this view.
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((inq) => (
            <div
              key={inq.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <h3 className="font-serif font-bold text-navy">
                    {inq.subject}
                  </h3>
                  <p className="text-xs text-slate-600">
                    From: <strong>{inq.name}</strong> ({inq.email}) •{" "}
                    {inq.createdAt.slice(0, 10)}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 h-fit rounded-full text-xs font-bold bg-surface border border-slate-200 text-navy">
                  {inq.status}
                </span>
              </div>

              <p className="text-sm text-slate-700 bg-surface p-3 rounded-lg border border-slate-200">
                {inq.message}
              </p>

              {inq.adminReply && (
                <p className="text-xs text-emeraldAction-700 bg-emeraldAction-50 p-3 rounded-lg">
                  <strong>Logged Reply:</strong> {inq.adminReply}
                </p>
              )}

              <textarea
                rows={2}
                placeholder="Write reply to send via Resend or log internally..."
                value={replyText[inq.id] ?? ""}
                onChange={(e) =>
                  setReplyText({ ...replyText, [inq.id]: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === inq.id || !replyText[inq.id]?.trim()}
                  onClick={() => updateInquiry(inq.id, "RESOLVED", true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emeraldAction text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reply &amp; Resolve</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === inq.id}
                  onClick={() => updateInquiry(inq.id, "IN_PROGRESS", false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  Mark In Progress
                </button>
                <button
                  type="button"
                  disabled={busyId === inq.id}
                  onClick={() => updateInquiry(inq.id, "ARCHIVED", false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600"
                >
                  Archive
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
