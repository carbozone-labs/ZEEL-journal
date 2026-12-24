"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";

export interface GatewaySessionData {
  orderId: string;
  amount: number;
  currency: "INR" | "USD";
  expiresAt: string;
  upiId: string;
  upiUri: string;
  upiQrDataUrl: string;
}

interface PaymentGatewayModalProps {
  submissionId: string;
  paperId: string;
  session: GatewaySessionData;
  onClose: () => void;
  onRestartSession: () => void;
  onSuccess: (paymentId: string, message: string) => void;
}

type ChannelTab = "UPI" | "NETBANKING";

export function PaymentGatewayModal({
  submissionId,
  paperId,
  session,
  onClose,
  onRestartSession,
  onSuccess,
}: PaymentGatewayModalProps) {
  const [channel, setChannel] = useState<ChannelTab>("UPI");
  const [utrReference, setUtrReference] = useState("");
  const [upiVpa, setUpiVpa] = useState("");
  const [bankName, setBankName] = useState("State Bank of India (SBI)");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(
      0,
      Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000)
    )
  );

  useEffect(() => {
    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [session.expiresAt]);

  const isExpired = secondsLeft <= 0;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const formattedAmount =
    session.currency === "INR"
      ? `₹${session.amount.toLocaleString("en-IN")}.00`
      : `$${session.amount}.00 USD`;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (isExpired) {
      setError("5-minute payment window expired. Please start a new session.");
      return;
    }

    const cleanedUtr = utrReference.trim();
    if (!/^[A-Za-z0-9]{10,30}$/.test(cleanedUtr)) {
      setError(
        "Please complete the payment first and enter the valid 10–30 character UTR / Transaction Reference ID from your UPI or Bank app."
      );
      return;
    }

    const channelDetail =
      channel === "UPI" ? upiVpa.trim() || "UPI QR" : bankName;

    setProcessing(true);
    try {
      const res = await fetch("/api/user/payments/gateway/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId,
          orderId: session.orderId,
          channel,
          utrReference: cleanedUtr,
          channelDetail,
        }),
      });
      const data = (await res.json()) as {
        success: boolean;
        expired?: boolean;
        paymentId?: string;
        message?: string;
      };
      if (!res.ok || !data.success || !data.paymentId) {
        setError(data.message || "Unable to verify UTR reference.");
        return;
      }
      onSuccess(
        data.paymentId,
        data.message || `UTR ${data.paymentId} submitted for verification.`
      );
    } catch {
      setError("Network error while submitting payment reference.");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zeel Journal Payment Gateway Checkout"
      className="fixed inset-0 z-50 bg-navy-900/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-gold/40 overflow-hidden animate-liquid-page-in">
        {/* Gateway Header + 5-Min Countdown */}
        <div className="bg-navy text-white px-6 py-4 flex items-center justify-between border-b-4 border-gold">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-gold font-bold">
              Zeel Journal Secure Checkout
            </p>
            <h3 className="text-lg font-serif font-bold text-white">
              {paperId} — {formattedAmount}
            </h3>
            <p className="text-[11px] text-slate-300 font-mono">
              Order: {session.orderId}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`px-3 py-1.5 rounded-full text-xs font-mono font-bold inline-flex items-center gap-1.5 ${
                isExpired
                  ? "bg-red-600 text-white"
                  : secondsLeft <= 60
                  ? "bg-gold text-white"
                  : "bg-emeraldAction text-white"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {mins}:{secs}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close payment gateway"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Channel Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-surface text-xs font-semibold">
          <button
            type="button"
            onClick={() => setChannel("UPI")}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              channel === "UPI"
                ? "border-emeraldAction text-navy bg-white"
                : "border-transparent text-slate-500 hover:text-navy"
            }`}
          >
            <Smartphone className="w-4 h-4 text-emeraldAction" />
            <span>UPI QR / App</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel("NETBANKING")}
            className={`py-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              channel === "NETBANKING"
                ? "border-emeraldAction text-navy bg-white"
                : "border-transparent text-slate-500 hover:text-navy"
            }`}
          >
            <Building2 className="w-4 h-4 text-navy" />
            <span>Bank Transfer / IMPS</span>
          </button>
        </div>

        {isExpired ? (
          <div className="p-6 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
            <div>
              <h4 className="font-serif font-bold text-navy text-lg">
                5-Minute Payment Window Expired
              </h4>
              <p className="text-xs text-slate-600 mt-1">
                For security, QR payment sessions expire after 5 minutes. Start
                a new session to continue.
              </p>
            </div>
            <button
              type="button"
              onClick={onRestartSession}
              className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-navy text-white text-sm font-semibold"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Generate New 5-Min QR Session</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}

            {channel === "UPI" && (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-surface border border-slate-200 rounded-xl p-4">
                  <img
                    src={session.upiQrDataUrl}
                    alt="UPI QR Code"
                    className="w-32 h-32 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                  />
                  <div className="space-y-1.5 text-xs text-slate-700">
                    <p className="font-bold text-navy text-sm">
                      Step 1: Scan &amp; Pay {formattedAmount}
                    </p>
                    <p>Use Google Pay, PhonePe, Paytm, or BHIM within 5 mins.</p>
                    <p className="font-mono text-emeraldAction-700 font-semibold">
                      UPI ID: {session.upiId}
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Your UPI ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
                  />
                </div>
              </div>
            )}

            {channel === "NETBANKING" && (
              <div className="space-y-3">
                <div className="bg-surface border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1">
                  <p className="font-bold text-navy">
                    Step 1: Transfer {formattedAmount} to Eagle Leap Publication
                  </p>
                  <p>
                    Use IMPS / NEFT and copy the Bank UTR / Reference Number
                    after transfer succeeds.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Your Bank Name
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
                  >
                    <option>State Bank of India (SBI)</option>
                    <option>HDFC Bank</option>
                    <option>ICICI Bank</option>
                    <option>Axis Bank</option>
                    <option>Bank of Maharashtra</option>
                    <option>Kotak Mahindra Bank</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="gateway-utr"
                className="block text-xs font-semibold text-navy mb-1"
              >
                Step 2: Enter 12-Digit UTR / Transaction Reference ID{" "}
                <span className="text-red-600">*</span>
              </label>
              <input
                id="gateway-utr"
                type="text"
                required
                minLength={10}
                maxLength={30}
                value={utrReference}
                onChange={(e) => setUtrReference(e.target.value)}
                placeholder="e.g., 434819204812 (from your payment receipt)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-navy"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Payment will only be verified after confirming this UTR against
                bank records.
              </p>
            </div>

            <button
              type="submit"
              disabled={processing}
              className="liquid-btn w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-60 text-white text-sm font-bold"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {processing
                  ? "Submitting UTR..."
                  : "Confirm Payment & Submit UTR"}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 pt-1">
              <Lock className="w-3.5 h-3.5 text-emeraldAction" />
              <span>5-Minute Timed Payment Window • Editorial Verified</span>
              <ShieldCheck className="w-3.5 h-3.5 text-gold-600" />
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
