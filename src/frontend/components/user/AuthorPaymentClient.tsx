"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  CreditCard,
  Download,
  Landmark,
  Smartphone,
} from "lucide-react";
import {
  PaymentGatewayModal,
  type GatewaySessionData,
} from "@frontend/components/user/PaymentGatewayModal";

interface AuthorPaymentClientProps {
  submission: {
    id: string;
    paperId: string;
    registrationId: string;
    title: string;
    country: string;
  };
  existingPayment: {
    currency: "INR" | "USD";
    amount: string;
    paymentMethod: string | null;
    transactionRef: string | null;
    paymentStatus: string;
    receiptNotes: string | null;
  } | null;
  upiId: string;
  editorEmail: string;
  authorName: string;
  authorEmail: string;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

export function AuthorPaymentClient({
  submission,
  existingPayment,
  upiId,
  editorEmail,
  authorName,
  authorEmail,
}: AuthorPaymentClientProps) {
  const router = useRouter();
  const defaultCurrency: "INR" | "USD" =
    existingPayment?.currency ??
    (submission.country.toLowerCase() === "india" ? "INR" : "USD");

  const [currency, setCurrency] = useState<"INR" | "USD">(defaultCurrency);
  const [includeDoi, setIncludeDoi] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<
    "UPI" | "BANK_TRANSFER" | "GPAY_PHONEPE_PAYTM"
  >("UPI");
  const [transactionRef, setTransactionRef] = useState(
    existingPayment?.transactionRef ?? ""
  );
  const [receiptNotes, setReceiptNotes] = useState(
    existingPayment?.receiptNotes ?? ""
  );
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gatewaySession, setGatewaySession] =
    useState<GatewaySessionData | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const baseFee = currency === "INR" ? 900 : 14;
  const doiFee = includeDoi ? (currency === "INR" ? 300 : 5) : 0;
  const totalFee = baseFee + doiFee;

  // Short pause so the author can read the success message first.
  function openDashboard() {
    setTimeout(() => {
      router.replace("/dashboard");
      router.refresh();
    }, 2000);
  }

  async function copyUpi() {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleSubmitUtr(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/user/payments/submit-utr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission.id,
          currency,
          includeDoi,
          paymentMethod,
          transactionRef,
          receiptNotes,
        }),
      });
      const data = (await res.json()) as { success: boolean; message: string };
      if (!res.ok || !data.success) {
        setStatusMsg({ type: "error", text: data.message });
        return;
      }
      setStatusMsg({ type: "success", text: data.message });
      router.refresh();
    } catch {
      setStatusMsg({
        type: "error",
        text: "Network error while submitting payment reference.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGatewayCheckout() {
    setSubmitting(true);
    setStatusMsg(null);

    try {
      const orderRes = await fetch("/api/user/payments/gateway/create-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submission.id,
          currency,
          includeDoi,
        }),
      });

      const orderData = (await orderRes.json()) as {
        success: boolean;
        mode?: "razorpay" | "sandbox_gateway";
        message?: string;
        keyId?: string;
        orderId?: string;
        amount?: number;
        currency?: "INR" | "USD";
        expiresAt?: string;
        upiId?: string;
        upiUri?: string;
        upiQrDataUrl?: string;
      };

      if (!orderRes.ok || !orderData.success || !orderData.orderId) {
        setStatusMsg({
          type: "error",
          text: orderData.message || "Unable to start payment gateway.",
        });
        return;
      }

      if (orderData.mode === "sandbox_gateway") {
        setGatewaySession({
          orderId: orderData.orderId,
          amount: orderData.amount ?? totalFee,
          currency: orderData.currency ?? currency,
          expiresAt:
            orderData.expiresAt ?? new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          upiId: orderData.upiId ?? upiId,
          upiUri: orderData.upiUri ?? "",
          upiQrDataUrl: orderData.upiQrDataUrl ?? "",
        });
        return;
      }

      if (!window.Razorpay) {
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        await new Promise<void>((resolve, reject) => {
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay"));
          document.body.appendChild(script);
        });
      }

      if (!window.Razorpay) {
        throw new Error("Razorpay SDK unavailable");
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "ZEEL MULTIDISCIPLINARY RESEARCH JOURNAL (Zeel Journal)",
        description: `APC Fee for ${submission.paperId}`,
        order_id: orderData.orderId,
        prefill: { name: authorName, email: authorEmail },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/user/payments/razorpay-verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              submissionId: submission.id,
              ...response,
            }),
          });
          const verifyData = (await verifyRes.json()) as {
            success: boolean;
            message: string;
          };
          setStatusMsg({
            type: verifyData.success ? "success" : "error",
            text: verifyData.message,
          });
          if (verifyData.success) openDashboard();
          else router.refresh();
        },
      });
      rzp.open();
    } catch {
      setStatusMsg({
        type: "error",
        text: "Unable to initiate online checkout. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div
          role="alert"
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            statusMsg.type === "success"
              ? "bg-emeraldAction-50 border-emeraldAction-100 text-emeraldAction-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Fee Calculator Card */}
      <div className="liquid-glass rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 pb-4">
          <div>
            <span className="text-xs font-mono font-bold text-gold-700">
              {submission.paperId} • {submission.registrationId}
            </span>
            <h2 className="text-lg font-serif font-bold text-navy mt-0.5">
              {submission.title}
            </h2>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-500 block">Total Payable</span>
            <span className="text-2xl font-serif font-bold text-emeraldAction-700">
              {currency === "INR" ? `₹${totalFee} INR` : `$${totalFee} USD`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-navy mb-1">
              Author Category / Currency
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "INR" | "USD")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
            >
              <option value="INR">Indian Author — ₹900 INR</option>
              <option value="USD">International Author — $14 USD</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-navy bg-white/70 border border-slate-200 rounded-xl px-4 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDoi}
              onChange={(e) => setIncludeDoi(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emeraldAction"
            />
            <span>
              Add Optional DOI ({currency === "INR" ? "+₹300 INR" : "+$5 USD"})
            </span>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={handleGatewayCheckout}
            className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
          >
            <CreditCard className="w-4 h-4 text-gold" />
            <span>
              {submitting
                ? "Opening Payment Gateway..."
                : "Pay Now via Online Payment Gateway"}
            </span>
          </button>
        </div>
      </div>

      {gatewaySession && (
        <PaymentGatewayModal
          submissionId={submission.id}
          paperId={submission.paperId}
          session={gatewaySession}
          onClose={() => setGatewaySession(null)}
          onRestartSession={() => {
            setGatewaySession(null);
            void handleGatewayCheckout();
          }}
          onSuccess={(_paymentId, msg) => {
            setGatewaySession(null);
            setStatusMsg({ type: "success", text: msg });
            openDashboard();
          }}
        />
      )}

      {/* UPI / Bank Transfer + UTR Submission */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 liquid-glass-dark text-white rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-gold">
            <Smartphone className="w-5 h-5" />
            <h3 className="text-lg font-serif font-bold text-white">
              UPI &amp; Bank Transfer Details
            </h3>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-4 space-y-2">
            <span className="text-xs text-slate-300 block">
              Official UPI ID (GPay / PhonePe / Paytm)
            </span>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-gold text-sm">
                {upiId}
              </span>
              <button
                type="button"
                onClick={copyUpi}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold"
              >
                {copiedUpi ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emeraldAction-100" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="bg-white/10 border border-white/15 rounded-xl p-4 space-y-1.5 text-xs text-slate-200">
            <div className="flex items-center gap-1.5 text-gold font-semibold mb-1">
              <Landmark className="w-4 h-4" />
              <span>Bank Transfer (NEFT / IMPS)</span>
            </div>
            <p>
              <strong>Account Name:</strong> Eagle Leap Publication
            </p>
            <p>
              <strong>Remark / Reference:</strong> {submission.paperId}
            </p>
            <p className="text-slate-300 pt-1">
              Email payment screenshot &amp; signed forms to{" "}
              <strong className="text-gold">{editorEmail}</strong>.
            </p>
          </div>

          <div className="space-y-2 pt-1 text-xs">
            <a
              href="/templates/copyright-form.pdf"
              download
              className="inline-flex items-center gap-1.5 text-gold hover:underline mr-4"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Copyright Form (.pdf)</span>
            </a>
            <a
              href="/templates/undertaking-form.pdf"
              download
              className="inline-flex items-center gap-1.5 text-gold hover:underline"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Undertaking Form (.pdf)</span>
            </a>
          </div>
        </div>

        <form
          onSubmit={handleSubmitUtr}
          className="lg:col-span-7 liquid-glass rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-lg font-serif font-bold text-navy">
            Submit Payment Reference (UTR / Transaction ID)
          </h3>
          <p className="text-xs text-slate-600">
            After paying via UPI, Google Pay, PhonePe, Paytm, or Bank Transfer,
            enter your transaction reference below for editorial verification.
          </p>

          <div>
            <label
              htmlFor="pay-method"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Payment Method
            </label>
            <select
              id="pay-method"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as "UPI" | "BANK_TRANSFER" | "GPAY_PHONEPE_PAYTM"
                )
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="UPI">UPI</option>
              <option value="GPAY_PHONEPE_PAYTM">
                Google Pay / PhonePe / Paytm
              </option>
              <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="utr-ref"
              className="block text-xs font-semibold text-navy mb-1"
            >
              UTR / Transaction Reference Number{" "}
              <span className="text-red-600">*</span>
            </label>
            <input
              id="utr-ref"
              type="text"
              required
              minLength={6}
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder="e.g., 434819204812 or TXN20261212"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <div>
            <label
              htmlFor="pay-notes"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Payment Notes (Optional)
            </label>
            <textarea
              id="pay-notes"
              rows={2}
              value={receiptNotes}
              onChange={(e) => setReceiptNotes(e.target.value)}
              placeholder="Date/time of transfer or sender account name..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="liquid-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {submitting
                ? "Submitting..."
                : "Submit Payment Reference for Verification"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
