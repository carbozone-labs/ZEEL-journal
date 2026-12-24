"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileSpreadsheet, RefreshCw, RotateCcw, XCircle } from "lucide-react";

interface PaymentItem {
  id: string;
  submissionId: string;
  paperId: string;
  currency: "INR" | "USD";
  amount: string;
  gateway: string;
  paymentMethod: string | null;
  transactionRef: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  invoiceNumber: string | null;
  paymentStatus: string;
  refundAmount: string | null;
  refundReason: string | null;
  copyrightFormReceived: boolean;
  undertakingFormReceived: boolean;
}

interface Totals {
  inrVerified: number;
  usdVerified: number;
  inrRefunded: number;
  usdRefunded: number;
  pendingCount: number;
  failedOrDisputedCount: number;
}

export function FinanceManagerClient({
  payments,
  totals,
}: {
  payments: PaymentItem[];
  totals: Totals;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currencyFilter, setCurrencyFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [refundTarget, setRefundTarget] = useState<PaymentItem | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundRef, setRefundRef] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const filtered = payments.filter((p) => {
    if (statusFilter !== "ALL" && p.paymentStatus !== statusFilter) return false;
    if (currencyFilter !== "ALL" && p.currency !== currencyFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.paperId.toLowerCase().includes(q) ||
        (p.invoiceNumber || "").toLowerCase().includes(q) ||
        (p.transactionRef || "").toLowerCase().includes(q) ||
        (p.razorpayPaymentId || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function callFinance(payload: Record<string, unknown>, id: string) {
    setBusyId(id);
    setMessage(null);
    const res = await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setBusyId(null);
    setMessage(data.success ? `Updated (${data.status || "OK"}).` : data.message);
    router.refresh();
  }

  async function reconcileRazorpay(paymentId: string) {
    setBusyId(paymentId);
    setMessage(null);
    const res = await fetch(`/api/admin/finance/reconcile/${paymentId}`, {
      method: "POST",
    });
    const data = await res.json();
    setBusyId(null);
    setMessage(
      data.success
        ? `Reconciled: status ${data.status}${data.invoiceNumber ? ` (${data.invoiceNumber})` : ""}.`
        : data.message
    );
    router.refresh();
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!refundTarget) return;
    await callFinance(
      {
        action: "RECORD_REFUND",
        paymentId: refundTarget.id,
        refundAmount: Number(refundAmount),
        refundRef,
        refundReason,
      },
      refundTarget.id
    );
    setRefundTarget(null);
    setRefundAmount("");
    setRefundRef("");
    setRefundReason("");
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Verified Revenue (INR)
          </p>
          <p className="text-2xl font-serif font-bold text-emeraldAction mt-1">
            ₹{totals.inrVerified.toLocaleString("en-IN")} INR
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Verified Revenue (USD)
          </p>
          <p className="text-2xl font-serif font-bold text-navy mt-1">
            ${totals.usdVerified.toLocaleString("en-US")} USD
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Pending Verification
          </p>
          <p className="text-2xl font-serif font-bold text-gold-700 mt-1">
            {totals.pendingCount}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Failed / Disputed
          </p>
          <p className="text-2xl font-serif font-bold text-red-700 mt-1">
            {totals.failedOrDisputedCount}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Refunded (INR | USD)
          </p>
          <p className="text-lg font-serif font-bold text-slate-700 mt-1">
            ₹{totals.inrRefunded.toLocaleString("en-IN")} | $
            {totals.usdRefunded.toLocaleString("en-US")}
          </p>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-gold-50 border border-gold-100 text-navy text-sm font-medium">
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search Paper ID, Invoice #, UTR, or Razorpay ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 min-w-[200px] rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Statuses</option>
          {[
            "PENDING",
            "INITIATED",
            "AUTHORIZED",
            "VERIFIED",
            "FAILED",
            "REFUNDED",
            "PARTIALLY_REFUNDED",
            "DISPUTED",
          ].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={currencyFilter}
          onChange={(e) => setCurrencyFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
        >
          <option value="ALL">All Currencies</option>
          <option value="INR">INR</option>
          <option value="USD">USD</option>
        </select>
        <a
          href="/api/admin/finance?format=csv"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy text-white text-xs font-semibold"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </a>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-surface uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Paper / Invoice</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Gateway &amp; Ref</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  No payment records match the selected filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="hover:bg-surface">
                  <td className="px-4 py-3 font-mono">
                    <Link
                      href={`/admin/submissions/${p.submissionId}`}
                      className="font-bold text-navy hover:underline"
                    >
                      {p.paperId}
                    </Link>
                    <div className="text-gold-700 font-semibold">
                      {p.invoiceNumber || "No invoice yet"}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {p.currency} {p.amount}
                    {p.refundAmount && (
                      <div className="text-[11px] text-red-600">
                        Refunded: {p.currency} {p.refundAmount}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div>{p.gateway}</div>
                    <div className="font-mono text-slate-500">
                      {p.razorpayPaymentId || p.transactionRef || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full font-bold bg-surface border border-slate-200 text-navy">
                      {p.paymentStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {p.paymentStatus === "PENDING" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() =>
                            callFinance(
                              { action: "APPROVE_UTR", paymentId: p.id },
                              p.id
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emeraldAction text-white font-semibold"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === p.id}
                          onClick={() =>
                            callFinance(
                              {
                                action: "REJECT_UTR",
                                paymentId: p.id,
                                notes: "UTR verification rejected",
                              },
                              p.id
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 text-red-700 font-semibold"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => reconcileRazorpay(p.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-navy font-semibold"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reconcile</span>
                    </button>
                    {p.invoiceNumber && (
                      <a
                        href={`/api/payments/${encodeURIComponent(p.id)}/invoice`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gold text-white font-semibold"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </a>
                    )}
                    {p.paymentStatus === "VERIFIED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefundTarget(p);
                          setRefundAmount(p.amount);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-300 text-red-700 font-semibold"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Refund</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {refundTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitRefund}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-lg font-serif font-bold text-navy">
              Record Refund — {refundTarget.paperId}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  Amount ({refundTarget.currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  Refund Ref ID
                </label>
                <input
                  type="text"
                  value={refundRef}
                  onChange={(e) => setRefundRef(e.target.value)}
                  placeholder="rfnd_..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">
                Mandatory Refund Reason
              </label>
              <textarea
                rows={3}
                required
                minLength={5}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for full or partial refund..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRefundTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === refundTarget.id}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Confirm Refund
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
