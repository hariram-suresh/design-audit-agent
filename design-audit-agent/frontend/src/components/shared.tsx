import React from "react";
import { Severity } from "../types";

// ─── Severity Badge ───────────────────────────────────────────────────────────
const SEV_STYLES: Record<Severity, string> = {
  critical: "bg-red-100 text-red-800 border border-red-200",
  high: "bg-orange-100 text-orange-800 border border-orange-200",
  medium: "bg-yellow-100 text-yellow-800 border border-yellow-200",
  low: "bg-gray-100 text-gray-700 border border-gray-200",
  info: "bg-blue-50 text-blue-700 border border-blue-200",
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${SEV_STYLES[severity]}`}
    >
      {severity}
    </span>
  );
}

// ─── Confidence Bar ───────────────────────────────────────────────────────────
export function ConfidenceBar({ value }: { value: number }) {
  const color =
    value >= 80 ? "bg-green-500" : value >= 50 ? "bg-yellow-500" : "bg-red-400";
  return (
    <div className="flex items-center gap-2 mt-2">
      <span className="text-[11px] text-gray-400 w-24 shrink-0">
        Confidence: {value}%
      </span>
      <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all duration-500`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

// ─── Upload Zone ─────────────────────────────────────────────────────────────
interface UploadZoneProps {
  label?: string;
  preview?: string | null;
  fileName?: string;
  onChange: (file: File) => void;
  accept?: string;
}

export function UploadZone({
  label,
  preview,
  fileName,
  onChange,
  accept = "image/png,image/jpeg,image/webp",
}: UploadZoneProps) {
  const id = React.useId();
  return (
    <div>
      {label && (
        <p className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 mb-1.5">
          {label}
        </p>
      )}
      <label
        htmlFor={id}
        className="block border border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 hover:bg-gray-50 transition-colors"
      >
        <input
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onChange(f);
          }}
        />
        {preview ? (
          <div className="p-2">
            <img
              src={preview}
              alt="Preview"
              className="w-full max-h-48 object-cover rounded"
            />
            {fileName && (
              <p className="text-[11px] text-center text-gray-400 mt-1 truncate">
                {fileName}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-content py-8 px-4 text-center">
            <svg
              className="w-8 h-8 text-gray-300 mb-2"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <p className="text-sm text-gray-500">Drop image or click to upload</p>
            <p className="text-[11px] text-gray-400 mt-1">PNG, JPG, WebP</p>
          </div>
        )}
      </label>
    </div>
  );
}

// ─── Copy JSON Button ─────────────────────────────────────────────────────────
export function CopyJsonButton({ data }: { data: unknown }) {
  const [copied, setCopied] = React.useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      className="text-[12px] px-3 py-1.5 border border-gray-200 rounded-md text-gray-500 hover:bg-gray-50 flex items-center gap-1.5 transition-colors"
    >
      {copied ? (
        <>
          <svg className="w-3.5 h-3.5 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Copied
        </>
      ) : (
        <>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy JSON
        </>
      )}
    </button>
  );
}

// ─── Loading Spinner ──────────────────────────────────────────────────────────
export function Spinner({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <svg
        className="w-4 h-4 animate-spin text-blue-500"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
        />
      </svg>
      {label}
    </div>
  );
}

// ─── Error Alert ──────────────────────────────────────────────────────────────
export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700 flex items-start gap-2">
      <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {message}
    </div>
  );
}

// ─── Stats Row ────────────────────────────────────────────────────────────────
export function StatsRow({ stats }: { stats: { label: string; value: string | number; color?: string }[] }) {
  return (
    <div className="grid grid-cols-4 gap-3 mb-4">
      {stats.map((s) => (
        <div key={s.label} className="bg-gray-50 rounded-lg p-3 text-center">
          <div className={`text-2xl font-semibold ${s.color || "text-gray-900"}`}>
            {s.value}
          </div>
          <div className="text-[11px] text-gray-400 uppercase tracking-wider mt-0.5">
            {s.label}
          </div>
        </div>
      ))}
    </div>
  );
}
