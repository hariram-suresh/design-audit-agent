import { L1Result, L2Result, L3Result } from "../types";

const BASE = "http://localhost:8000/api";

export async function analyzeLevel1(file: File): Promise<L1Result> {
  const form = new FormData();
  form.append("image", file);
  const res = await fetch(`${BASE}/level1/analyze`, { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Level 1 analysis failed");
  }
  return res.json();
}

export async function compareLevel2(
  baseline: File,
  current: File
): Promise<L2Result> {
  const form = new FormData();
  form.append("baseline", baseline);
  form.append("current", current);
  const res = await fetch(`${BASE}/level2/compare`, { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Level 2 comparison failed");
  }
  return res.json();
}

export async function scanLevel3(
  url: string,
  username: string,
  password: string,
  pages: string[],
  refreshBaseline: boolean
): Promise<L3Result> {
  const form = new FormData();
  form.append("url", url);
  form.append("username", username);
  form.append("password", password);
  form.append("pages", JSON.stringify(pages));
  form.append("refresh_baseline", String(refreshBaseline));
  const res = await fetch(`${BASE}/level3/scan`, { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Level 3 scan failed");
  }
  return res.json();
}
