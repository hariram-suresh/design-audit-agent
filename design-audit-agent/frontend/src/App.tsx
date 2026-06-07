import React, { useState } from "react";
import Level1 from "./pages/Level1";
import Level2 from "./pages/Level2";
import Level3 from "./pages/Level3";

const LEVELS = [
  {
    id: 1,
    label: "Level 1",
    title: "Single Page Audit",
    desc: "Analyze one screenshot across 5 design principles",
    color: "bg-green-50 text-green-700 border-green-200",
    dot: "bg-green-400",
    criteria: [
      "Min 3 findings per screenshot",
      "Severity: critical → info",
      "Confidence score per finding",
      "Zero hallucinations",
    ],
  },
  {
    id: 2,
    label: "Level 2",
    title: "Before / After Regression",
    desc: "Diff two screenshots and classify each visual change",
    color: "bg-yellow-50 text-yellow-700 border-yellow-200",
    dot: "bg-yellow-400",
    criteria: [
      "5+ visual differences detected",
      "Hex values & px measurements",
      "Accessibility regression flags",
      "Overall net verdict",
    ],
  },
  {
    id: 3,
    label: "Level 3",
    title: "Autonomous Scan",
    desc: "Configure target + credentials, agent runs end-to-end",
    color: "bg-red-50 text-red-700 border-red-200",
    dot: "bg-red-400",
    criteria: [
      "Authenticates autonomously",
      "3+ pages per scan cycle",
      "Filters dynamic content",
      "Completes in < 3 min",
    ],
  },
] as const;

export default function App() {
  const [active, setActive] = useState<1 | 2 | 3 | null>(null);

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>
            <span className="font-semibold text-gray-900">Design Audit Agent</span>
          </div>
          <span className="text-[11px] text-gray-400 uppercase tracking-widest font-medium">
            Powered by Gemini Flash
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Level selector */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {LEVELS.map((l) => {
            const isActive = active === l.id;
            return (
              <button
                key={l.id}
                onClick={() => setActive(isActive ? null : (l.id as 1 | 2 | 3))}
                className={`text-left p-4 rounded-xl border transition-all ${
                  isActive
                    ? "border-blue-500 bg-white ring-2 ring-blue-500 ring-offset-1 shadow-sm"
                    : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2 h-2 rounded-full ${l.dot}`} />
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-wider border px-1.5 py-0.5 rounded ${l.color}`}
                  >
                    {l.label}
                  </span>
                </div>
                <h3 className="font-semibold text-sm text-gray-900 mb-1">{l.title}</h3>
                <p className="text-[12px] text-gray-500 mb-3 leading-relaxed">{l.desc}</p>
                <ul className="space-y-1">
                  {l.criteria.map((c) => (
                    <li
                      key={c}
                      className="flex items-start gap-1.5 text-[11px] text-gray-500"
                    >
                      <svg
                        className="w-3 h-3 text-gray-400 mt-0.5 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2.5}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {c}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {/* Active workspace */}
        {active && (
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            {active === 1 && <Level1 />}
            {active === 2 && <Level2 />}
            {active === 3 && <Level3 />}
          </div>
        )}

        {!active && (
          <div className="text-center py-16 text-gray-400">
            <svg
              className="w-12 h-12 mx-auto mb-3 text-gray-200"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2"
              />
            </svg>
            <p className="text-sm">Select a level above to begin</p>
          </div>
        )}
      </main>
    </div>
  );
}
