"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
} from "lucide-react";
import { isAllCapsText } from "@backend/utils/validators";
import {
  Step1PaperInfo,
  type Step1Data,
} from "@frontend/components/submit/Step1PaperInfo";
import {
  Step2AuthorsAddress,
  type AddressFormData,
  type AuthorFormItem,
} from "@frontend/components/submit/Step2AuthorsAddress";
import {
  MANDATORY_DECLARATIONS,
  Step3ReviewSubmit,
} from "@frontend/components/submit/Step3ReviewSubmit";

interface SubmissionWizardProps {
  researchAreas: string[];
  editorEmail: string;
  initialAuthor?: Partial<AuthorFormItem>;
}

interface SuccessResult {
  paperId: string;
  registrationId: string;
  emailDispatched: boolean;
}

const STEPS = [
  { id: 1, label: "Paper Info" },
  { id: 2, label: "Authors & Address" },
  { id: 3, label: "Review & Submit" },
] as const;

const ALLOWED_TITLE_REGEX = /^[\p{L}\p{M}\p{N}\s.,:;'"!?()\-–—/&+]+$/u;

export function SubmissionWizard({
  researchAreas,
  editorEmail,
  initialAuthor,
}: SubmissionWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [step1, setStep1] = useState<Step1Data>({
    previousPaperId: "",
    title: "",
    researchArea: "",
    language: "English",
    manuscriptFile: null,
    plagiarismReport: null,
    aiReport: null,
    fundingStatement: "",
    ethicsApproval: "",
    conflictOfInterest: "",
    dataAvailability: "",
    aiUseDisclosure: "",
  });

  const [authors, setAuthors] = useState<AuthorFormItem[]>([
    {
      fullName: initialAuthor?.fullName ?? "",
      designation: initialAuthor?.designation ?? "",
      institution: initialAuthor?.institution ?? "",
      email: initialAuthor?.email ?? "",
      mobile: initialAuthor?.mobile ?? "",
    },
  ]);

  const [address, setAddress] = useState<AddressFormData>({
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    country: "India",
    pincode: "",
  });

  const [declarations, setDeclarations] = useState<boolean[]>(
    MANDATORY_DECLARATIONS.map(() => false)
  );

  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaQuestion, setCaptchaQuestion] = useState("");
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [loadingCaptcha, setLoadingCaptcha] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState<SuccessResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadCaptcha = useCallback(async () => {
    setLoadingCaptcha(true);
    try {
      const res = await fetch("/api/captcha", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { question: string; token: string };
      setCaptchaQuestion(data.question);
      setCaptchaToken(data.token);
      setCaptchaAnswer("");
    } finally {
      setLoadingCaptcha(false);
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  function validateStep1(): boolean {
    const nextErrors: Record<string, string> = {};
    const trimmedTitle = step1.title.trim();

    if (trimmedTitle.length < 10) {
      nextErrors.title = "Title must be at least 10 characters.";
    } else if (!ALLOWED_TITLE_REGEX.test(trimmedTitle)) {
      nextErrors.title =
        "Title contains unsupported characters. Use English/Devanagari letters, numbers, and basic punctuation.";
    } else if (isAllCapsText(trimmedTitle)) {
      nextErrors.title = "Manuscript title must not be in ALL-CAPS.";
    }

    if (!step1.researchArea) {
      nextErrors.researchArea = "Please select a research area.";
    }

    if (!step1.manuscriptFile) {
      nextErrors.manuscriptFile =
        "Manuscript file (.doc or .docx) is required.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function validateStep2(): boolean {
    const nextErrors: Record<string, string> = {};

    authors.forEach((a, idx) => {
      const prefix = `author_${idx}`;
      if (a.fullName.trim().length < 2) {
        nextErrors[`${prefix}_fullName`] = "Full name is required.";
      } else if (isAllCapsText(a.fullName.trim())) {
        nextErrors[`${prefix}_fullName`] = "Name must not be in ALL-CAPS.";
      }

      if (a.designation.trim().length < 2) {
        nextErrors[`${prefix}_designation`] = "Designation is required.";
      }
      if (a.institution.trim().length < 2) {
        nextErrors[`${prefix}_institution`] = "Institution is required.";
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email.trim())) {
        nextErrors[`${prefix}_email`] = "Enter a valid email address.";
      }
      if (!/^\d{10}$/.test(a.mobile.trim())) {
        nextErrors[`${prefix}_mobile`] = "Mobile must be exactly 10 digits.";
      }
    });

    if (address.addressLine1.trim().length < 4) {
      nextErrors.addressLine1 = "Address Line 1 is required.";
    }
    if (address.city.trim().length < 2) {
      nextErrors.city = "City is required.";
    }
    if (address.state.trim().length < 2) {
      nextErrors.state = "State is required.";
    }
    if (address.country.trim().length < 2) {
      nextErrors.country = "Country is required.";
    }
    if (!/^\d{6}$/.test(address.pincode.trim())) {
      nextErrors.pincode = "Pincode must be exactly 6 digits.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleFinalSubmit() {
    setSubmitError(null);
    setSubmitting(true);

    try {
      const formData = new FormData();
      const payload = {
        previousPaperId: step1.previousPaperId,
        title: step1.title,
        researchArea: step1.researchArea,
        language: step1.language,
        authors,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        country: address.country,
        pincode: address.pincode,
        declarationsAccepted: declarations.every(Boolean),
        fundingStatement: step1.fundingStatement,
        ethicsApproval: step1.ethicsApproval,
        conflictOfInterest: step1.conflictOfInterest,
        dataAvailability: step1.dataAvailability,
        aiUseDisclosure: step1.aiUseDisclosure,
        captchaToken,
        captchaAnswer,
      };

      formData.append("payload", JSON.stringify(payload));
      if (step1.manuscriptFile) {
        formData.append("manuscriptFile", step1.manuscriptFile);
      }
      if (step1.plagiarismReport) {
        formData.append("plagiarismReport", step1.plagiarismReport);
      }
      if (step1.aiReport) {
        formData.append("aiReport", step1.aiReport);
      }

      const res = await fetch("/api/submissions", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        success: boolean;
        message?: string;
        paperId?: string;
        registrationId?: string;
        emailDispatched?: boolean;
      };

      if (!res.ok || !data.success || !data.paperId || !data.registrationId) {
        setSubmitError(
          data.message || "Submission failed. Please verify all details."
        );
        await loadCaptcha();
        return;
      }

      setSuccessResult({
        paperId: data.paperId,
        registrationId: data.registrationId,
        emailDispatched: Boolean(data.emailDispatched),
      });
    } catch {
      setSubmitError("Network error occurred while submitting manuscript.");
      await loadCaptcha();
    } finally {
      setSubmitting(false);
    }
  }

  async function copyToClipboard(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  if (successResult) {
    return (
      <div className="liquid-glass rounded-2xl p-6 sm:p-10 text-center space-y-6 animate-liquid-page-in">
        <div className="w-16 h-16 rounded-full bg-emeraldAction-50 text-emeraldAction flex items-center justify-center mx-auto shadow-sm">
          <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-navy">
            Manuscript Submitted Successfully
          </h2>
          <p className="text-sm sm:text-base text-slate-700 max-w-xl mx-auto">
            Your paper has been recorded in the editorial queue. Please save
            your unique identifiers below for tracking and correspondence.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto">
          <div className="liquid-glass-card rounded-xl p-4 text-left">
            <div className="relative z-10">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Paper ID
              </span>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-lg font-mono font-bold text-navy">
                  {successResult.paperId}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard("paperId", successResult.paperId)
                  }
                  className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-300 text-xs font-semibold text-navy hover:bg-slate-50"
                >
                  {copiedField === "paperId" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emeraldAction" />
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
          </div>

          <div className="liquid-glass-card rounded-xl p-4 text-left">
            <div className="relative z-10">
              <span className="text-xs font-semibold text-slate-500 uppercase">
                Registration ID
              </span>
              <div className="flex items-center justify-between gap-2 mt-1">
                <span className="text-lg font-mono font-bold text-emeraldAction-700">
                  {successResult.registrationId}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      "registrationId",
                      successResult.registrationId
                    )
                  }
                  className="liquid-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-300 text-xs font-semibold text-navy hover:bg-slate-50"
                >
                  {copiedField === "registrationId" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emeraldAction" />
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
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-700">
          A confirmation receipt has been sent to{" "}
          <strong className="text-navy">{authors[0]?.email}</strong> (and
          notified to <span className="font-medium">{editorEmail}</span>).
        </p>

        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="liquid-btn px-5 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
          >
            Return to Homepage
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="liquid-btn px-5 py-2.5 rounded-full border border-slate-300 bg-white/85 hover:bg-white text-navy text-sm font-semibold"
          >
            Submit Another Paper
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="liquid-glass rounded-2xl border border-gold/40 p-5 text-sm text-navy-800">
        <div className="flex items-center gap-2 font-serif font-bold text-navy mb-2">
          <Info className="w-5 h-5 text-gold-700 shrink-0" aria-hidden="true" />
          <span>Important Submission Instructions</span>
        </div>
        <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-slate-700">
          <li>
            <strong>No ALL-CAPS:</strong> Do not enter manuscript titles or
            author names in all uppercase letters.
          </li>
          <li>
            <strong>File Format Mandate:</strong> Upload manuscripts strictly in{" "}
            <strong>.doc</strong> or <strong>.docx</strong> format (max 10 MB).
          </li>
          <li>
            <strong>Valid Contact:</strong> Provide a 10-digit mobile number and
            6-digit pincode for official communication.
          </li>
          <li>
            <strong>Post-Acceptance Forms:</strong> Copyright Transfer &amp;
            Undertaking forms will be sent via email after formal acceptance.
          </li>
        </ul>
      </div>

      <div className="liquid-glass rounded-2xl p-4">
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((item) => {
            const isCompleted = step > item.id;
            const isCurrent = step === item.id;

            return (
              <li
                key={item.id}
                className={`flex items-center justify-center sm:justify-start gap-2.5 px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all duration-300 ${
                  isCurrent
                    ? "bg-navy text-white border-navy shadow-md"
                    : isCompleted
                    ? "bg-emeraldAction-50/90 text-emeraldAction-700 border-emeraldAction-100"
                    : "bg-white/60 text-slate-500 border-white/70"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isCurrent
                      ? "bg-gold text-white"
                      : isCompleted
                      ? "bg-emeraldAction text-white"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : item.id}
                </span>
                <span className="truncate">
                  Step {item.id}: {item.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="liquid-glass rounded-2xl p-6 sm:p-8 overflow-hidden">
        {submitError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50/90 text-red-700 text-sm flex items-start gap-2.5"
          >
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
        )}

        <div key={step} className="liquid-step-enter">
          {step === 1 && (
            <Step1PaperInfo
              data={step1}
              researchAreas={researchAreas}
              errors={errors}
              onChange={(patch) => setStep1((prev) => ({ ...prev, ...patch }))}
              onNext={() => {
                if (validateStep1()) setStep(2);
              }}
            />
          )}

          {step === 2 && (
            <Step2AuthorsAddress
              authors={authors}
              address={address}
              errors={errors}
              onAuthorsChange={setAuthors}
              onAddressChange={(patch) =>
                setAddress((prev) => ({ ...prev, ...patch }))
              }
              onBack={() => {
                setErrors({});
                setStep(1);
              }}
              onNext={() => {
                if (validateStep2()) setStep(3);
              }}
            />
          )}

          {step === 3 && (
            <Step3ReviewSubmit
              step1={step1}
              authors={authors}
              address={address}
              declarations={declarations}
              captchaQuestion={captchaQuestion}
              captchaAnswer={captchaAnswer}
              loadingCaptcha={loadingCaptcha}
              submitting={submitting}
              onToggleDeclaration={(idx) =>
                setDeclarations((prev) =>
                  prev.map((val, i) => (i === idx ? !val : val))
                )
              }
              onCaptchaAnswerChange={setCaptchaAnswer}
              onRefreshCaptcha={loadCaptcha}
              onJumpToStep={(target) => {
                setErrors({});
                setStep(target);
              }}
              onBack={() => setStep(2)}
              onSubmit={handleFinalSubmit}
            />
          )}
        </div>
      </div>
    </div>
  );
}
