"use client";

import { ArrowRight } from "lucide-react";
import { FileDropzone } from "@frontend/components/submit/FileDropzone";

export interface Step1Data {
  previousPaperId: string;
  title: string;
  researchArea: string;
  language: "English" | "Hindi" | "Marathi";
  manuscriptFile: File | null;
  plagiarismReport: File | null;
  aiReport: File | null;
  fundingStatement: string;
  ethicsApproval: string;
  conflictOfInterest: string;
  dataAvailability: string;
  aiUseDisclosure: string;
}

interface Step1PaperInfoProps {
  data: Step1Data;
  researchAreas: string[];
  errors: Record<string, string>;
  onChange: (updated: Partial<Step1Data>) => void;
  onNext: () => void;
}

export function Step1PaperInfo({
  data,
  researchAreas,
  errors,
  onChange,
  onNext,
}: Step1PaperInfoProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="previousPaperId"
            className="block text-sm font-semibold text-navy mb-1"
          >
            Previous Paper ID{" "}
            <span className="text-xs font-normal text-slate-500">
              (Optional — for resubmissions)
            </span>
          </label>
          <input
            id="previousPaperId"
            type="text"
            value={data.previousPaperId}
            onChange={(e) => onChange({ previousPaperId: e.target.value })}
            placeholder="e.g., JRN-2025-00142"
            className="w-full rounded-lg border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
          />
        </div>

        <div>
          <label
            htmlFor="language"
            className="block text-sm font-semibold text-navy mb-1"
          >
            Manuscript Language <span className="text-red-600">*</span>
          </label>
          <select
            id="language"
            value={data.language}
            onChange={(e) =>
              onChange({
                language: e.target.value as "English" | "Hindi" | "Marathi",
              })
            }
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/90 focus:outline-none focus:ring-2 focus:ring-navy"
          >
            <option value="English">English</option>
            <option value="Hindi">Hindi (हिन्दी)</option>
            <option value="Marathi">Marathi (मराठी)</option>
          </select>
          {errors.language && (
            <p className="text-xs text-red-600 mt-1">{errors.language}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="paperTitle"
          className="block text-sm font-semibold text-navy mb-1"
        >
          Manuscript Title <span className="text-red-600">*</span>
        </label>
        <input
          id="paperTitle"
          type="text"
          value={data.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Enter full title in Title Case (English, हिन्दी, or मराठी — no ALL-CAPS)"
          className="w-full rounded-lg border border-slate-300 bg-white/85 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
        />
        {errors.title && (
          <p className="text-xs text-red-600 mt-1">{errors.title}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="researchArea"
          className="block text-sm font-semibold text-navy mb-1"
        >
          Research Area / Discipline <span className="text-red-600">*</span>
        </label>
        <select
          id="researchArea"
          value={data.researchArea}
          onChange={(e) => onChange({ researchArea: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white/90 focus:outline-none focus:ring-2 focus:ring-navy"
        >
          <option value="">-- Select Research Area --</option>
          {researchAreas.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
          <option value="Other">Other</option>
        </select>
        {errors.researchArea && (
          <p className="text-xs text-red-600 mt-1">{errors.researchArea}</p>
        )}
      </div>

      <FileDropzone
        id="manuscriptFile"
        label="Manuscript File"
        required
        accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        allowedExtensions={["doc", "docx"]}
        file={data.manuscriptFile}
        onChange={(file) => onChange({ manuscriptFile: file })}
        error={errors.manuscriptFile}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FileDropzone
          id="plagiarismReport"
          label="Plagiarism Similarity Report"
          accept=".pdf,application/pdf"
          allowedExtensions={["pdf"]}
          file={data.plagiarismReport}
          onChange={(file) => onChange({ plagiarismReport: file })}
          error={errors.plagiarismReport}
        />

        <FileDropzone
          id="aiReport"
          label="AI Content Check Report"
          accept=".pdf,application/pdf"
          allowedExtensions={["pdf"]}
          file={data.aiReport}
          onChange={(file) => onChange({ aiReport: file })}
          error={errors.aiReport}
        />
      </div>

      <details className="rounded-xl border border-slate-200 bg-white/70 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-navy">
          Research Integrity &amp; Ethics Disclosures{" "}
          <span className="text-xs font-normal text-slate-500">
            (Optional — Funding, Ethics, COI, Data Availability, AI Use)
          </span>
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          <div>
            <label
              htmlFor="fundingStatement"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Funding Statement
            </label>
            <input
              id="fundingStatement"
              type="text"
              value={data.fundingStatement}
              onChange={(e) => onChange({ fundingStatement: e.target.value })}
              placeholder="e.g., No external funding received / Grant ID"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="ethicsApproval"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Ethics Committee Approval
            </label>
            <input
              id="ethicsApproval"
              type="text"
              value={data.ethicsApproval}
              onChange={(e) => onChange({ ethicsApproval: e.target.value })}
              placeholder="e.g., Institutional Ethics Committee Ref # / Not Applicable"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="conflictOfInterest"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Conflict of Interest Statement
            </label>
            <input
              id="conflictOfInterest"
              type="text"
              value={data.conflictOfInterest}
              onChange={(e) => onChange({ conflictOfInterest: e.target.value })}
              placeholder="e.g., The authors declare no conflicts of interest."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label
              htmlFor="dataAvailability"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Data Availability Statement
            </label>
            <input
              id="dataAvailability"
              type="text"
              value={data.dataAvailability}
              onChange={(e) => onChange({ dataAvailability: e.target.value })}
              placeholder="e.g., Data available on reasonable request / Repository URL"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <label
              htmlFor="aiUseDisclosure"
              className="block text-xs font-semibold text-navy mb-1"
            >
              Generative AI Use Disclosure
            </label>
            <input
              id="aiUseDisclosure"
              type="text"
              value={data.aiUseDisclosure}
              onChange={(e) => onChange({ aiUseDisclosure: e.target.value })}
              placeholder="e.g., No generative AI tools were used / Used only for language editing"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
          </div>
        </div>
      </details>

      <div className="pt-4 border-t border-slate-200/70 flex justify-end">
        <button
          type="button"
          onClick={onNext}
          className="liquid-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-navy hover:bg-navy-600 text-white text-sm font-semibold"
        >
          <span>Continue to Authors &amp; Address</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
