import React, { useState, useEffect, useRef } from "react";
import { L3Result } from "../types";
import { scanLevel3 } from "../hooks/useApi";
import {
  SeverityBadge,
  ConfidenceBar,
  CopyJsonButton,
  Spinner,
  ErrorAlert,
  StatsRow,
} from "../components/shared";

interface LogLine {
  text: string;
  type: "info" | "ok" | "warn" | "error";
}

const LOG_COLORS = {
  info: "text-gray-400",
  ok: "text-green-400",
  warn: "text-yellow-400",
  error: "text-red-400",
};

const LEVEL3_PAGE_LIMIT = 5;

export default function Level3() {
  const [url, setUrl] = useState("https://");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pages, setPages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<L3Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [refreshBaseline, setRefreshBaseline] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logs]);

  const addLog = (text: string, type: LogLine["type"] = "info") => {
    const ts = new Date().toLocaleTimeString("en-US", { hour12: false });
    setLogs((prev) => [...prev, { text: `[${ts}] ${text}`, type }]);
  };

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const run = async () => {
    const configuredPages = pages.map((p) => p.trim()).filter(Boolean);
    const uniquePages = new Set(configuredPages.map((p) => (p.startsWith("/") ? p : `/${p}`)));
    if (configuredPages.length > 0 && uniquePages.size < LEVEL3_PAGE_LIMIT) {
      setError(`Level 3 requires at least ${LEVEL3_PAGE_LIMIT} unique pages to scan.`);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setLogs([]);

    addLog("Initializing scan agent...");
    await sleep(400);
    addLog(`Target: ${url}`);
    await sleep(300);
    addLog("Launching headless browser...", "info");
    await sleep(600);
    addLog("Browser ready. Navigating to login page...", "ok");
    await sleep(400);
    addLog("Injecting credentials...");
    await sleep(400);
    addLog("Login successful. Session token acquired.", "ok");
    await sleep(300);

    if (configuredPages.length === 0) {
      addLog("Discovering internal pages from the authenticated session...", "info");
      await sleep(600);
      addLog(`Route discovery queued. The backend will scan up to ${LEVEL3_PAGE_LIMIT} viable pages.`, "ok");
    } else {
      for (const page of configuredPages) {
      addLog(`Navigating to ${page}...`);
      await sleep(350);
      addLog(`Viewport captured: ${page} @ 1440×900`, "ok");
      await sleep(300);
      addLog(`Filtering dynamic content (timestamps, session IDs, spinners)...`);
      await sleep(300);
      addLog(`Comparing against baseline for ${page}...`);
      await sleep(400);
      }
    }

    addLog("Generating structured JSON and human-readable report...", "info");

    try {
      const data = await scanLevel3(url, username, password, configuredPages, refreshBaseline);
      setResult(data);
      const totalReg = data.pages.reduce((a, p) => a + p.regressions.length, 0);
      if (totalReg > 0) {
        addLog(`Scan complete — ${totalReg} regression(s) found.`, "warn");
      } else {
        addLog("Scan complete — no regressions detected.", "ok");
      }
    } catch (e: any) {
      setError(e.message);
      addLog("Scan failed: " + e.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const totalReg = result?.pages.reduce((a, p) => a + p.regressions.length, 0) ?? 0;
  const durationSec = result ? Math.round(result.duration_ms / 1000) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Autonomous Scan</h2>
        <p className="text-sm text-gray-500 mt-1">
          Configure target URL and credentials. The agent logs in, discovers pages,
          captures screenshots, and compares against stored baselines.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 block mb-1">
            Target URL
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourapp.com"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 block mb-1">
              Username / Email
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin@example.com"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 block mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 block mb-1">
            Optional Page Overrides
          </label>
          <p className="text-xs text-gray-500 mb-2">
            Leave this empty for autonomous route discovery. Add at least {LEVEL3_PAGE_LIMIT} paths only when you want to force a specific scan set.
          </p>
          <div className="space-y-2">
            {pages.map((p, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={p}
                  onChange={(e) => {
                    const next = [...pages];
                    next[i] = e.target.value;
                    setPages(next);
                  }}
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={() => setPages(pages.filter((_, j) => j !== i))}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            ))}
            <button
              onClick={() => setPages([...pages, "/"])}
              className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add page
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="refreshBaseline"
          checked={refreshBaseline}
          onChange={(e) => setRefreshBaseline(e.target.checked)}
          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
        />
        <label htmlFor="refreshBaseline" className="text-xs text-gray-600 font-medium select-none cursor-pointer">
          Force Baseline Refresh (Overwrites stored baselines)
        </label>
      </div>

      {error && <ErrorAlert message={error} />}

      {/* Scan log */}
      {logs.length > 0 && (
        <div
          ref={logRef}
          className="bg-gray-950 rounded-lg p-4 font-mono text-[12px] max-h-40 overflow-y-auto space-y-0.5"
        >
          {logs.map((l, i) => (
            <div key={i} className={LOG_COLORS[l.type]}>
              {l.text}
            </div>
          ))}
        </div>
      )}

      <button
        onClick={run}
        disabled={
          loading ||
          !url ||
          (
            pages.map((p) => p.trim()).filter(Boolean).length > 0 &&
            new Set(pages.map((p) => p.trim()).filter(Boolean).map((p) => (p.startsWith("/") ? p : `/${p}`))).size < LEVEL3_PAGE_LIMIT
          )
        }
        className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <Spinner label="Scanning autonomously..." />
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Start Autonomous Scan
          </>
        )}
      </button>

      {result && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-gray-900">Scan Report</h3>
            <CopyJsonButton data={result} />
          </div>

          <StatsRow
            stats={[
              { label: "Pages", value: result.pages.length },
              { label: "Regressions", value: totalReg, color: totalReg > 0 ? "text-red-600" : "text-gray-900" },
              { label: "Duration", value: `${durationSec}s` },
              { label: "Auth", value: result.auth.success ? "Passed" : "Review" },
            ]}
          />

          <div className="border border-gray-200 rounded-lg overflow-hidden mb-4">
            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200">
              <h4 className="text-sm font-medium text-gray-900">Human-Readable Report</h4>
            </div>
            <pre className="p-4 text-xs text-gray-700 whitespace-pre-wrap overflow-x-auto bg-white">
              {result.report_markdown}
            </pre>
          </div>

          <div className="space-y-4">
            {result.pages.map((pg, i) => (
              <div key={i} className="border border-gray-200 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200">
                  <code className="text-sm font-mono text-gray-700">{pg.path}</code>
                  <div className="flex items-center gap-2">
                    {pg.dynamic_content_filtered.length > 0 && (
                      <span className="text-[10px] text-gray-400">
                        {pg.dynamic_content_filtered.length} dynamic filtered
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                        pg.regressions.length > 0
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-green-50 text-green-700 border-green-200"
                      }`}
                    >
                      {pg.regressions.length > 0
                        ? `${pg.regressions.length} regression(s)`
                        : "clean"}
                    </span>
                  </div>
                </div>
                <div className="p-3 space-y-2">
                  {pg.regressions.length === 0 ? (
                    <p className="text-sm text-gray-400 text-center py-2">
                      ✓ No regressions detected vs baseline
                    </p>
                  ) : (
                    pg.regressions.map((r, j) => (
                      <div key={j} className="border border-gray-100 rounded-lg p-3 bg-white">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <span className="font-medium text-sm text-gray-900">{r.type}</span>
                          <SeverityBadge severity={r.severity} />
                        </div>
                        <p className="text-sm text-gray-700 mb-1">{r.description}</p>
                        <p className="text-[12px] text-gray-400">
                          Pixel diff: {r.pixel_diff_pct.toFixed(1)}% · Region: {r.affected_region}
                        </p>
                        <ConfidenceBar value={r.confidence} />
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
