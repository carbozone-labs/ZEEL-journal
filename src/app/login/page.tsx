"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, BookOpen, LogIn } from "lucide-react";

export default function AuthorLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/user/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json()) as { success: boolean; message?: string };
      if (!res.ok || !data.success) {
        setError(data.message || "Invalid email or password.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md mx-auto my-14 px-4">
      <div className="liquid-glass rounded-2xl overflow-hidden">
        <div className="bg-navy text-white px-6 py-5 border-b-4 border-gold space-y-2">
          <span className="liquid-pill inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gold/20 border border-gold/40 text-gold text-[11px] font-bold uppercase tracking-wider">
            <BookOpen className="w-3 h-3" aria-hidden="true" />
            Author / Researcher Portal
          </span>
          <h1 className="text-xl font-serif font-bold text-white">
            Author Sign In
          </h1>
          <p className="text-xs text-slate-300">
            Track your manuscript status, APC verification, and certificates.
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

          <div>
            <label
              htmlFor="user-login-email"
              className="block text-sm font-semibold text-navy mb-1"
            >
              Email Address
            </label>
            <input
              id="user-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@university.edu"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <div>
            <label
              htmlFor="user-login-password"
              className="block text-sm font-semibold text-navy mb-1"
            >
              Password
            </label>
            <input
              id="user-login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="liquid-btn w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? "Signing In..." : "Sign In to Dashboard"}</span>
          </button>

          <p className="text-center text-xs text-slate-600 pt-2">
            New researcher?{" "}
            <Link
              href="/register"
              className="font-semibold text-navy hover:text-gold-600 underline"
            >
              Create an Author Account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
