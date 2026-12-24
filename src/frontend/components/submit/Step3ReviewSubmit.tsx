"use client";

import { ArrowLeft, Edit3, RefreshCw, Send, ShieldCheck } from "lucide-react";
import type { Step1Data } from "@frontend/components/submit/Step1PaperInfo";
import type {
  AddressFormData,
  AuthorFormItem,
} from "@frontend/components/submit/Step2AuthorsAddress";

export const MANDATORY_DECLARATIONS = [
  "This manuscript is original, unpublished, and is not currently under consideration by any other journal or conference.",
  "All listed authors have contributed significantly to the research and approve this final version for submission.",
  "The manuscript adheres to our plagiarism policy (≤6% similarity) and COPE ethical data integrity standards.",
  "I understand that Copyright Transfer and Author Undertaking forms will be emailed after formal peer-review acceptance.",
  "I agree to the Paper Processing Charge (₹900 INR Indian Authors / $14 USD Foreign Authors) applicable only upon formal acceptance.",
];

interface Step3ReviewSubmitProps {
  step1: Step1Data;
  authors: AuthorFormItem[];
  address: AddressFormData;
  declarations: boolean[];
  captchaQuestion: string;
  captchaAnswer: string;
  loadingCaptcha: boolean;
  submitting: boolean;
  onToggleDeclaration: (index: number) => void;
  onCaptchaAnswerChange: (value: string) => void;
  onRefreshCaptcha: () => void;
  onJumpToStep: (step: 1 | 2) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function Step3ReviewSubmit({
  step1,
  authors,
  address,
  declarations,
  captchaQuestion,
  captchaAnswer,
  loadingCaptcha,
  submitting,
  onToggleDeclaration,
  onCaptchaAnswerChange,
  onRefreshCaptcha,
  onJumpToStep,
  onBack,
  onSubmit,
}: Step3ReviewSubmitProps) {
  const allChecked = declarations.every(Boolean);
  const canSubmit = allChecked && captchaAnswer.trim().length > 0 && !submitting;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white/70 p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <h3 className="text-base font-serif font-bold text-navy">
            1. Manuscript Details
          </h3>
          <button
            type="button"
            onClick={() => onJumpToStep(1)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emeraldAction hover:underline"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold text-slate-500">Title</dt>
            <dd className="font-semibold text-navy mt-0.5">{step1.title}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Research Area
            </dt>
            <dd className="text-slate-800">{step1.researchArea}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">Language</dt>
            <dd className="text-slate-800">{step1.language}</dd>
          </div>
          {step1.previousPaperId && (
            <div>
              <dt className="text-xs font-semibold text-slate-500">
                Previous Paper ID
              </dt>
              <dd className="text-slate-800">{step1.previousPaperId}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-semibold text-slate-500">
              Manuscript File
            </dt>
            <dd className="text-slate-800">{step1.manuscriptFile?.name}</dd>
          </div>
          {step1.plagiarismReport && (
            <div>
              <dt className="text-xs font-semibold text-slate-500">
                Plagiarism Report
              </dt>
              <dd className="text-slate-800">{step1.plagiarismReport.name}</dd>
            </div>
          )}
          {step1.aiReport && (
            <div>
              <dt className="text-xs font-semibold text-slate-500">AI Report</dt>
              <dd className="text-slate-800">{step1.aiReport.name}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white/70 p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <h3 className="text-base font-serif font-bold text-navy">
            2. Authors &amp; Communication Address
          </h3>
          <button
            type="button"
            onClick={() => onJumpToStep(2)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emeraldAction hover:underline"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Edit</span>
          </button>
        </div>

        <div className="space-y-2">
          {authors.map((a, idx) => (
            <div
              key={idx}
              className="text-sm bg-white rounded-lg border border-slate-200 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
            >
              <div>
                <span className="font-semibold text-navy">{a.fullName}</span>
                {idx === 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded text-[11px] font-bold bg-gold-50 text-gold-700 border border-gold-100">
                    Corresponding
                  </span>
                )}
                <p className="text-xs text-slate-600">
                  {a.designation}, {a.institution}
                </p>
              </div>
              <div className="text-xs text-slate-600 sm:text-right">
                <p>{a.email}</p>
                <p>{a.mobile}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="text-sm text-slate-700 pt-1">
          <span className="text-xs font-semibold text-slate-500 block">
            Address
          </span>
          {address.addressLine1}
          {address.addressLine2 ? `, ${address.addressLine2}` : ""},{" "}
          {address.city}, {address.state}, {address.country} — {address.pincode}
        </div>
      </div>

      <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-5 space-y-3">
        <div className="flex items-center gap-2 text-navy">
          <ShieldCheck className="w-5 h-5 text-gold" aria-hidden="true" />
          <h3 className="text-base font-serif font-bold">
            Ethical &amp; Originality Declarations
          </h3>
        </div>
        <div className="space-y-2.5">
          {MANDATORY_DECLARATIONS.map((text, idx) => (
            <label
              key={idx}
              className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={declarations[idx]}
                onChange={() => onToggleDeclaration(idx)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-emeraldAction focus:ring-emeraldAction"
              />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white/85 p-5 space-y-3">
        <label
          htmlFor="captchaAnswer"
          className="block text-sm font-semibold text-navy"
        >
          Security Verification (CAPTCHA){" "}
          <span className="text-red-600">*</span>
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 rounded-lg bg-navy text-gold font-mono font-bold text-sm tracking-wide">
            {loadingCaptcha ? "Loading..." : captchaQuestion}
          </div>
          <button
            type="button"
            onClick={onRefreshCaptcha}
            disabled={loadingCaptcha}
            aria-label="Refresh CAPTCHA"
            className="p-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${loadingCaptcha ? "animate-spin" : ""}`}
            />
          </button>
          <input
            id="captchaAnswer"
            type="text"
            inputMode="numeric"
            value={captchaAnswer}
            onChange={(e) => onCaptchaAnswerChange(e.target.value)}
            placeholder="Enter answer"
            className="w-36 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="liquid-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-navy text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className="liquid-btn inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emeraldAction hover:bg-emeraldAction-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>{submitting ? "Submitting Manuscript..." : "Submit Paper"}</span>
        </button>
      </div>
    </div>
  );
}
