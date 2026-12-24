"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Send, CheckCircle2, AlertCircle } from "lucide-react";

export function EditorialApplyForm() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    designation: "",
    institution: "",
    specialization: "",
    orcidOrScholarUrl: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/editorial-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as {
        success: boolean;
        message: string;
      };

      if (!res.ok || !data.success) {
        setStatus({ type: "error", text: data.message });
        return;
      }

      setStatus({ type: "success", text: data.message });
      setForm({
        fullName: "",
        email: "",
        designation: "",
        institution: "",
        specialization: "",
        orcidOrScholarUrl: "",
        message: "",
      });
    } catch {
      setStatus({
        type: "error",
        text: "Network error while submitting application.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="liquid-glass rounded-2xl overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-6 py-4 bg-navy-50/70 hover:bg-navy-100/60 flex items-center justify-between text-left transition-colors"
      >
        <div>
          <h3 className="text-lg font-serif font-bold text-navy">
            Join the Editorial Board / Reviewer Panel
          </h3>
          <p className="text-xs sm:text-sm text-slate-600">
            Senior academicians and Ph.D. holders may apply to serve as
            Associate Editors or Peer Reviewers.
          </p>
        </div>
        {open ? (
          <ChevronUp className="w-5 h-5 text-navy shrink-0" />
        ) : (
          <ChevronDown className="w-5 h-5 text-navy shrink-0" />
        )}
      </button>

      {open && (
        <form onSubmit={handleSubmit} className="p-6 space-y-4 border-t border-slate-200/70">
          {status && (
            <div
              role="alert"
              className={`p-3.5 rounded-lg border text-sm flex items-start gap-2 ${
                status.type === "success"
                  ? "bg-emeraldAction-50 border-emeraldAction-100 text-emeraldAction-700"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {status.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Full Name (e.g., Dr. Sanjay Verma)"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
            <input
              type="email"
              required
              placeholder="Academic Email Address"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
            <input
              type="text"
              required
              placeholder="Designation (e.g., Professor)"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
            <input
              type="text"
              required
              placeholder="Institution / University"
              value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })}
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
            <input
              type="text"
              required
              placeholder="Area of Specialization"
              value={form.specialization}
              onChange={(e) =>
                setForm({ ...form, specialization: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
            <input
              type="url"
              placeholder="ORCID or Google Scholar URL (Optional)"
              value={form.orcidOrScholarUrl}
              onChange={(e) =>
                setForm({ ...form, orcidOrScholarUrl: e.target.value })
              }
              className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <textarea
            rows={4}
            required
            placeholder="Briefly describe your publication record and peer-review experience..."
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/85 focus:outline-none focus:ring-2 focus:ring-navy"
          />

          <button
            type="submit"
            disabled={submitting}
            className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting ? "Submitting Application..." : "Submit Application"}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
