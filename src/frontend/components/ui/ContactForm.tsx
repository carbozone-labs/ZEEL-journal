"use client";

import { useState } from "react";
import { Send, CheckCircle2, AlertCircle } from "lucide-react";

interface FieldErrors {
  name?: string[];
  email?: string[];
  subject?: string[];
  message?: string[];
}

export function ContactForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = (await res.json()) as {
        success: boolean;
        message: string;
        errors?: FieldErrors;
      };

      if (!res.ok || !data.success) {
        setFieldErrors(data.errors ?? {});
        setStatus({
          type: "error",
          text: data.message || "Please review the highlighted fields.",
        });
        return;
      }

      setStatus({ type: "success", text: data.message });
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      setStatus({
        type: "error",
        text: "Network error. Please try again shortly.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {status && (
        <div
          role="alert"
          className={`p-4 rounded-lg border flex items-start gap-2.5 text-sm ${
            status.type === "success"
              ? "bg-emeraldAction-50 border-emeraldAction-100 text-emeraldAction-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {status.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="contact-name"
            className="block text-sm font-semibold text-navy mb-1"
          >
            Full Name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Dr. Aarav Kulkarni"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
          {fieldErrors.name?.[0] && (
            <p className="text-xs text-red-600 mt-1">{fieldErrors.name[0]}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="block text-sm font-semibold text-navy mb-1"
          >
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="author@university.edu"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
          {fieldErrors.email?.[0] && (
            <p className="text-xs text-red-600 mt-1">{fieldErrors.email[0]}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="contact-subject"
          className="block text-sm font-semibold text-navy mb-1"
        >
          Subject
        </label>
        <input
          id="contact-subject"
          type="text"
          required
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          placeholder="Manuscript Inquiry / Reviewer Application"
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
        />
        {fieldErrors.subject?.[0] && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.subject[0]}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="contact-message"
          className="block text-sm font-semibold text-navy mb-1"
        >
          Message (English / हिन्दी / मराठी)
        </label>
        <textarea
          id="contact-message"
          rows={5}
          required
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          placeholder="Write your query for the Editorial Office..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
        />
        {fieldErrors.message?.[0] && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.message[0]}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="liquid-btn inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-semibold"
      >
        <Send className="w-4 h-4" aria-hidden="true" />
        <span>{submitting ? "Sending Inquiry..." : "Send Inquiry"}</span>
      </button>
    </form>
  );
}
