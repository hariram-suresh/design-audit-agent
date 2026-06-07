import React, { useState } from "react";
import { L1Result } from "../types";
import { analyzeLevel1 } from "../hooks/useApi";
import {
  UploadZone,
  SeverityBadge,
  ConfidenceBar,
  CopyJsonButton,
  Spinner,
  ErrorAlert,
  StatsRow,
} from "../components/shared";

export default function Level1() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<L1Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (f: File) => {
    setFile(f);
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  };

  const run = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await analyzeLevel1(file);
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const findings = result?.findings ?? [];
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const avgConf =
    findings.length > 0
      ? Math.round(findings.reduce((a, f) => a + f.confidence, 0) / findings.length)
      : 0;

  const verdict =
    critical > 0
      ? { label: "Needs Work", cls: "bg-red-50 text-red-700 border-red-200" }
      : high > 0
      ? { label: "Review Needed", cls: "bg-yellow-50 text-yellow-700 border-yellow-200" }
      : { label: "Looks Good", cls: "bg-green-50 text-green-700 border-green-200" };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Single Page Audit</h2>
        <p className="text-sm text-gray-500 mt-1">
          Upload a screenshot to audit across Visual Hierarchy, Contrast (WCAG AA),
          Spacing, Alignment, and Consistency.
        </p>
      </div>

      <UploadZone
        preview={preview}
        fileName={file?.name}
        onChange={handleFile}
      />

      {error && <ErrorAlert message={error} />}

      <button
        onClick={run}
        disabled={!file || loading}
        className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <Spinner label="Analyzing screenshot..." />
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            Run Design Audit
          </>
        )}
      </button>

      {result && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-gray-900">
              Results
              <span className={`ml-2 text-[11px] border px-2 py-0.5 rounded ${verdict.cls}`}>
                {verdict.label}
              </span>
            </h3>
            <CopyJsonButton data={result} />
          </div>

          <StatsRow
            stats={[
              { label: "Total", value: findings.length },
              { label: "Critical", value: critical, color: critical > 0 ? "text-red-600" : "text-gray-900" },
              { label: "High", value: high, color: high > 0 ? "text-orange-500" : "text-gray-900" },
              { label: "Avg Conf", value: `${avgConf}%` },
            ]}
          />

          <div className="space-y-3">
            {findings.map((f, i) => (
              <div
                key={i}
                className="border border-gray-200 rounded-lg p-4 bg-white"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="font-medium text-sm text-gray-900">
                    {f.principle}
                  </span>
                  <SeverityBadge severity={f.severity} />
                </div>
                <p className="text-[12px] text-gray-400 mb-1">
                  📍 {f.location}
                </p>
                <p className="text-sm text-gray-700 mb-2">{f.issue}</p>
                <div className="bg-blue-50 border-l-2 border-blue-400 pl-3 py-1 rounded-r text-sm text-blue-800">
                  <span className="font-medium">Fix: </span>
                  {f.recommendation}
                </div>
                <ConfidenceBar value={f.confidence} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
