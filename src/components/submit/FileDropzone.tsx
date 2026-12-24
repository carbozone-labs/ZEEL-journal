"use client";

import { useRef, useState } from "react";
import { UploadCloud, FileText, X } from "lucide-react";

interface FileDropzoneProps {
  id: string;
  label: string;
  required?: boolean;
  accept: string;
  allowedExtensions: string[];
  maxSizeMb?: number;
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
}

export function FileDropzone({
  id,
  label,
  required = false,
  accept,
  allowedExtensions,
  maxSizeMb = 10,
  file,
  onChange,
  error,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function validateAndSet(candidate: File | null) {
    setLocalError(null);
    if (!candidate) {
      onChange(null);
      return;
    }

    const ext = candidate.name.split(".").pop()?.toLowerCase() ?? "";
    if (!allowedExtensions.includes(ext)) {
      setLocalError(
        `Unsupported format. Allowed: ${allowedExtensions
          .map((e) => `.${e}`)
          .join(", ")}`
      );
      return;
    }

    if (candidate.size > maxSizeMb * 1024 * 1024) {
      setLocalError(`File exceeds maximum size of ${maxSizeMb} MB.`);
      return;
    }

    onChange(candidate);
  }

  function formatSize(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  const displayError = localError || error;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-navy">
        {label}{" "}
        {required ? (
          <span className="text-red-600">*</span>
        ) : (
          <span className="text-xs font-normal text-slate-500">(Optional)</span>
        )}
      </label>

      {!file ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            validateAndSet(dropped);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragging
              ? "border-emeraldAction bg-emeraldAction-50"
              : "border-slate-300 bg-white/70 hover:border-navy"
          }`}
        >
          <UploadCloud
            className="w-7 h-7 text-gold mx-auto mb-2"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-navy">
            Drag &amp; drop file here, or{" "}
            <span className="text-emeraldAction underline">browse</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Accepted: {allowedExtensions.map((e) => `.${e}`).join(", ")} (Max{" "}
            {maxSizeMb} MB)
          </p>
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              validateAndSet(selected);
            }}
          />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emeraldAction-100 bg-emeraldAction-50 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText
              className="w-5 h-5 text-emeraldAction shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy truncate">
                {file.name}
              </p>
              <p className="text-xs text-slate-600">{formatSize(file.size)}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            aria-label={`Remove ${file.name}`}
            className="p-1.5 rounded-lg text-slate-600 hover:text-red-700 hover:bg-red-50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {displayError && (
        <p className="text-xs text-red-600 font-medium">{displayError}</p>
      )}
    </div>
  );
}
