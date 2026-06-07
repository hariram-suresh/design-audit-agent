import React, { useState } from "react";
import { L2Result } from "../types";
import { compareLevel2 } from "../hooks/useApi";
import {
  UploadZone,
  ConfidenceBar,
  CopyJsonButton,
  Spinner,
  ErrorAlert,
  StatsRow,
} from "../components/shared";

const TYPE_STYLES = {
  regression: "bg-red-50 text-red-700 border border-red-200",
  improvement: "bg-green-50 text-green-700 border border-green-200",
  neutral: "bg-gray-100 text-gray-600 border border-gray-200",
};

const NET_DIRECTION_STYLES = {
  improvement: "bg-green-50 text-green-700 border-green-200",
  regression: "bg-red-50 text-red-700 border-red-200",
  mixed: "bg-yellow-50 text-yellow-700 border-yellow-200",
  neutral: "bg-gray-50 text-gray-600 border-gray-200",
};

interface ImageState {
  file: File | null;
  preview: string | null;
}

export default function Level2() {
  const [baseline, setBaseline] = useState<ImageState>({ file: null, preview: null });
  const [current, setCurrent] = useState<ImageState>({ file: null, preview: null });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<L2Result | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = (
    setter: React.Dispatch<React.SetStateAction<ImageState>>
  ) => (f: File) => {
    setResult(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) =>
      setter({ file: f, preview: e.target?.result as string });
    reader.readAsDataURL(f);
  };

  const run = async () => {
    if (!baseline.file || !current.file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await compareLevel2(baseline.file, current.file);
      setResult(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const diffs = result?.diffs ?? [];
  const regressions = diffs.filter((d) => d.type === "regression").length;
  const improvements = diffs.filter((d) => d.type === "improvement").length;
  const a11yFlags = diffs.filter((d) => d.accessibility_flag).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Before / After Regression</h2>
        <p className="text-sm text-gray-500 mt-1">
          Upload a baseline and a current screenshot to detect visual regressions,
          improvements, and accessibility changes.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <UploadZone
          label="Baseline (before)"
          preview={baseline.preview}
          fileName={baseline.file?.name}
          onChange={handleUpload(setBaseline)}
        />
        <UploadZone
          label="Current (after)"
          preview={current.preview}
          fileName={current.file?.name}
          onChange={handleUpload(setCurrent)}
        />
      </div>

      {error && <ErrorAlert message={error} />}

      <button
        onClick={run}
        disabled={!baseline.file || !current.file || loading}
        className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <Spinner label="Comparing screenshots..." />
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            Run Regression Analysis
          </>
        )}
      </button>

      {result && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-medium text-gray-900 inline">Diff Analysis</h3>
              <span
                className={`ml-2 text-[11px] border px-2 py-0.5 rounded ${
                  NET_DIRECTION_STYLES[result.net_direction]
                }`}
              >
                {result.net_direction}
              </span>
            </div>
            <CopyJsonButton data={result} />
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 mb-4 text-sm text-gray-700 italic">
            {result.verdict}
          </div>

          <StatsRow
            stats={[
              { label: "Changes", value: diffs.length },
              { label: "Regressions", value: regressions, color: regressions > 0 ? "text-red-600" : "text-gray-900" },
              { label: "Improvements", value: improvements, color: improvements > 0 ? "text-green-600" : "text-gray-900" },
              { label: "A11y Flags", value: a11yFlags, color: a11yFlags > 0 ? "text-orange-500" : "text-gray-900" },
            ]}
          />

          <div className="space-y-3">
            {diffs.map((d, i) => (
              <div key={i} className="border border-gray-200 rounded-lg p-4 bg-white">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="font-medium text-sm text-gray-900">{d.element}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {d.accessibility_flag && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-200">
                        A11y
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
                        TYPE_STYLES[d.type]
                      }`}
                    >
                      {d.type}
                    </span>
                  </div>
                </div>

                <p className="text-[12px] text-gray-400 mb-1">📍 {d.location}</p>
                <p className="text-sm text-gray-700 mb-2">{d.change}</p>

                {(d.hex_before || d.hex_after) && (
                  <div className="flex items-center gap-2 mb-2">
                    {d.hex_before && (
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-4 h-4 rounded border border-gray-300"
                          style={{ background: d.hex_before }}
                        />
                        <code className="text-[11px] text-gray-500">{d.hex_before}</code>
                      </div>
                    )}
                    {d.hex_before && d.hex_after && (
                      <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    )}
                    {d.hex_after && (
                      <div className="flex items-center gap-1.5">
                        <div
                          className="w-4 h-4 rounded border border-gray-300"
                          style={{ background: d.hex_after }}
                        />
                        <code className="text-[11px] text-gray-500">{d.hex_after}</code>
                      </div>
                    )}
                  </div>
                )}

                <div className="bg-gray-50 border-l-2 border-gray-300 pl-3 py-1 rounded-r text-sm text-gray-600">
                  {d.ux_impact}
                </div>
                <ConfidenceBar value={d.confidence} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
