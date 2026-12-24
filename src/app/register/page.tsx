"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, BookOpen, UserPlus } from "lucide-react";

export default function AuthorRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    mobile: "",
    designation: "",
    institution: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/user/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !data.success) {
        setError(data.message || "Registration failed.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto my-12 px-4">
      <div className="liquid-glass rounded-2xl overflow-hidden">
        <div className="bg-navy text-white px-6 py-5 border-b-4 border-gold space-y-2">
          <span className="liquid-pill inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gold/20 border border-gold/40 text-gold text-[11px] font-bold uppercase tracking-wider">
            <BookOpen className="w-3 h-3" aria-hidden="true" />
            Author / Researcher Portal
          </span>
          <h1 className="text-xl font-serif font-bold text-white">
            Create Author Account
          </h1>
          <p className="text-xs text-slate-300">
            Register once to auto-fill submissions and track peer-review status.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="reg-name"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Full Name <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Dr. Aarav Kulkarni"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Email Address <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="researcher@university.edu"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Password (min 8 chars) <span className="text-red-600">*</span>
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="reg-mobile"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Mobile (10 digits)
              </label>
              <input
                id="reg-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) =>
                  setForm({
                    ...form,
                    mobile: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div>
              <label
                htmlFor="reg-designation"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Designation
              </label>
              <input
                id="reg-designation"
                type="text"
                value={form.designation}
                onChange={(e) =>
                  setForm({ ...form, designation: e.target.value })
                }
                placeholder="Assistant Professor"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="reg-institution"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Institution / Affiliation
              </label>
              <input
                id="reg-institution"
                type="text"
                value={form.institution}
                onChange={(e) =>
                  setForm({ ...form, institution: e.target.value })
                }
                placeholder="Savitribai Phule Pune University"
                className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="liquid-btn w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <UserPlus className="w-4 h-4" />
            <span>{loading ? "Creating Account..." : "Register & Continue"}</span>
          </button>

          <p className="text-center text-xs text-slate-600 pt-2">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-navy hover:text-gold-600 underline"
            >
              Sign in here
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
