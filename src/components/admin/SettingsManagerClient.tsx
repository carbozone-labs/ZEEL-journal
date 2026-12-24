"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";

interface SettingItem {
  id: string;
  key: string;
  value: string;
  description: string | null;
}

interface ProviderHealth {
  database: string;
  r2: string;
  resend: string;
  razorpay: string;
}

export function SettingsManagerClient({
  settings,
  health,
}: {
  settings: SettingItem[];
  health: ProviderHealth;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(settings.map((s) => [s.key, s.value]))
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function saveSetting(key: string) {
    setBusyKey(key);
    setMessage(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value: values[key] ?? "" }),
    });
    const data = await res.json();
    setBusyKey(null);
    setMessage(
      data.success ? `Saved setting "${key}" and logged to AuditLog.` : data.message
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

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h2 className="text-base font-serif font-bold text-navy">
          Live Infrastructure &amp; Provider Health
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {[
            ["Neon PostgreSQL", health.database],
            ["Cloudflare R2", health.r2],
            ["Resend Email", health.resend],
            ["Razorpay Gateway", health.razorpay],
          ].map(([label, status]) => (
            <div
              key={label}
              className="p-3 rounded-lg bg-surface border border-slate-200"
            >
              <p className="text-slate-500 font-semibold">{label}</p>
              <p
                className={`text-sm font-bold mt-1 uppercase ${
                  status === "ok" || status === "configured"
                    ? "text-emeraldAction"
                    : "text-amber-700"
                }`}
              >
                {status}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200 shadow-sm">
        {settings.map((s) => (
          <div
            key={s.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <div className="sm:w-64 shrink-0">
              <p className="font-mono text-xs font-bold text-navy">{s.key}</p>
              {s.description && (
                <p className="text-[11px] text-slate-500">{s.description}</p>
              )}
            </div>
            <input
              type="text"
              value={values[s.key] ?? ""}
              onChange={(e) =>
                setValues({ ...values, [s.key]: e.target.value })
              }
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={busyKey === s.key}
              onClick={() => saveSetting(s.key)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
