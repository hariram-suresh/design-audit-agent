// Level 1
export interface L1Finding {
  principle: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  location: string;
  issue: string;
  recommendation: string;
  confidence: number;
}

export interface L1Result {
  findings: L1Finding[];
}

// Level 2
export interface L2Diff {
  element: string;
  location: string;
  type: "improvement" | "regression" | "neutral";
  change: string;
  hex_before: string | null;
  hex_after: string | null;
  accessibility_flag: boolean;
  ux_impact: string;
  confidence: number;
}

export interface L2Result {
  verdict: string;
  net_direction: "improvement" | "regression" | "mixed" | "neutral";
  diffs: L2Diff[];
}

// Level 3
export interface L3Regression {
  type: string;
  severity: "critical" | "high" | "medium" | "low";
  description: string;
  pixel_diff_pct: number;
  affected_region: string;
  confidence: number;
}

export interface L3Page {
  path: string;
  screenshot_captured: boolean;
  dynamic_content_filtered: string[];
  regressions: L3Regression[];
}

export interface L3Auth {
  attempted: boolean;
  credentials_injected: boolean;
  username_field_found: boolean;
  password_field_found: boolean;
  submitted: boolean;
  redirected: boolean;
  start_url: string | null;
  final_url: string | null;
  success: boolean;
  message: string;
}

export interface L3Navigation {
  path: string;
  url: string;
  http_status: number | null;
  screenshot_captured: boolean;
  error: string | null;
}

export interface L3Result {
  baseline_run: boolean;
  scan_url: string;
  duration_ms: number;
  auth: L3Auth;
  navigation: L3Navigation[];
  report_markdown: string;
  report_path: string;
  pages: L3Page[];
}

export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type LevelId = 1 | 2 | 3;
