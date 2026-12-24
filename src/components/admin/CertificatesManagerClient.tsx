"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Award, Ban, Plus, RefreshCw } from "lucide-react";

interface CertRecordItem {
  id: string;
  certificateNumber: string;
  certificateType: string;
  recipientName: string;
  recipientRole: string;
  institution: string;
  paperId: string | null;
  status: string;
  revokedReason: string | null;
  issuedAt: string;
}

export function CertificatesManagerClient({
  records,
}: {
  records: CertRecordItem[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    certificateType: "REVIEWER",
    recipientName: "",
    recipientRole: "Peer Reviewer",
    institution: "",
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const visible = records.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.certificateNumber.toLowerCase().includes(q) ||
      r.recipientName.toLowerCase().includes(q) ||
      (r.paperId || "").toLowerCase().includes(q)
    );
  });

  async function issueCertificate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await fetch("/api/admin/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setBusy(false);
    if (!data.success) {
      setMessage(data.message || "Failed to issue certificate.");
      return;
    }
    setForm({
      certificateType: "REVIEWER",
      recipientName: "",
      recipientRole: "Peer Reviewer",
      institution: "",
    });
    setMessage(`Issued ${data.record.certificateNumber}.`);
    router.refresh();
  }

  async function revokeCertificate(id: string) {
    const reason = window.prompt("Enter mandatory revocation reason:");
    if (!reason || reason.trim().length < 5) return;
    setBusy(true);
    const res = await fetch("/api/admin/certificates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REVOKE",
        certificateId: id,
        revokedReason: reason.trim(),
      }),
    });
    const data = await res.json();
    setBusy(false);
    setMessage(
      data.success
        ? `Revoked ${data.record.certificateNumber}.`
        : data.message
    );
    router.refresh();
  }

  async function reissueCertificate(id: string) {
    setBusy(true);
    const res = await fetch("/api/admin/certificates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REISSUE", certificateId: id }),
    });
    const data = await res.json();
    setBusy(false);
    setMessage(
      data.success
        ? `Reissued as ${data.record.certificateNumber}.`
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

      <form
        onSubmit={issueCertificate}
        className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3"
      >
        <h2 className="text-base font-serif font-bold text-navy flex items-center gap-2">
          <Plus className="w-4 h-4 text-emeraldAction" />
          <span>Issue Reviewer / Editorial Board Certificate</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={form.certificateType}
            onChange={(e) =>
              setForm({ ...form, certificateType: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="REVIEWER">REVIEWER</option>
            <option value="EDITOR">EDITOR</option>
            <option value="AUTHOR">AUTHOR</option>
          </select>
          <input
            type="text"
            required
            placeholder="Recipient Full Name"
            value={form.recipientName}
            onChange={(e) =>
              setForm({ ...form, recipientName: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Role / Designation"
            value={form.recipientRole}
            onChange={(e) =>
              setForm({ ...form, recipientRole: e.target.value })
            }
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Institution"
            value={form.institution}
            onChange={(e) => setForm({ ...form, institution: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 rounded-lg bg-emeraldAction text-white text-xs font-semibold"
        >
          Issue Sequential Certificate
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <input
          type="search"
          placeholder="Search Certificate Number (CERT-...), Recipient, or Paper ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-surface uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Certificate #</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Recipient</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  No certificate records in registry yet.
                </td>
              </tr>
            ) : (
              visible.map((r) => (
                <tr key={r.id} className="hover:bg-surface">
                  <td className="px-4 py-3 font-mono font-bold text-navy">
                    <div>{r.certificateNumber}</div>
                    {r.paperId && (
                      <div className="text-[11px] text-slate-500">
                        {r.paperId}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {r.certificateType}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-navy">
                      {r.recipientName}
                    </div>
                    <div className="text-slate-500">
                      {r.recipientRole}, {r.institution}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        r.status === "ACTIVE"
                          ? "bg-emeraldAction-50 text-emeraldAction-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {r.status}
                    </span>
                    {r.revokedReason && (
                      <div className="text-[11px] text-red-600 mt-0.5">
                        {r.revokedReason}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {r.status === "ACTIVE" && (
                      <>
                        <a
                          href={`/api/admin/certificates?downloadId=${encodeURIComponent(r.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gold text-white font-semibold"
                        >
                          <Award className="w-3 h-3" />
                          <span>PDF</span>
                        </a>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => revokeCertificate(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 text-red-700 font-semibold"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Revoke</span>
                        </button>
                      </>
                    )}
                    {r.status === "REVOKED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => reissueCertificate(r.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-navy text-white font-semibold"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Reissue</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
