import os
import time
import json
import shutil
import logging
from typing import Any
from fastapi import APIRouter, Form, HTTPException
from fastapi.responses import JSONResponse
from utils.gemini import call_gemini, image_part, clean_json
from utils.image_diff import compare_screenshots, get_slug
from utils.browser import capture_screenshots
from config import BASELINES_DIR, CAPTURED_DIR

logger = logging.getLogger("design_audit.routes.level3")

router = APIRouter(prefix="/level3", tags=["Level 3 - Autonomous Scan"])

LEVEL3_PAGE_LIMIT = 5

L3_COMPARE_PROMPT = """You are a senior UX regression auditor.
Compare these two screenshots of the page '{page_path}':
1st image: BASELINE (before)
2nd image: CURRENT (after)

We detected a visual change with a pixel diff of {diff_pct}%.
Evaluate if the differences are real regressions (bugs, alignment issues, layout shifts, unreadable text, broken CSS) OR if they are benign dynamic content (timestamps, usernames, dynamic charts, loading spinners, session tokens, dynamic numbers).

Return ONLY valid JSON in this format:
{{
  "dynamic_content_filtered": ["list of strings detailing benign changes filtered out, e.g. 'Timestamp updated from 10:14 to 10:15'"],
  "regressions": [
    {{
      "type": "<Layout Break|Color Shift|Spacing Compression|Unreadable Text|Missing Element>",
      "severity": "<critical|high|medium|low>",
      "description": "<one sentence detailing what broke and why it is a regression>",
      "pixel_diff_pct": {diff_pct},
      "affected_region": "<approximate location on screen, e.g. 'top right header'>",
      "confidence": <integer 0-100>
    }}
  ]
}}

Rules:
- If all differences are benign / dynamic, regressions must be an empty list [].
- Never hallucinate: only report regressions that are clearly visible between the two images.
- Give a specific description and recommendation where possible."""

def _normalize_pages(pages: list[Any]) -> list[str]:
    normalized = []
    for page in pages:
        if not isinstance(page, str):
            raise ValueError
        page_path = page.strip()
        if not page_path:
            raise ValueError
        normalized.append(page_path if page_path.startswith("/") else f"/{page_path}")
    return normalized

def _parse_configured_pages(pages: str) -> list[str]:
    if not pages.strip():
        return []

    parsed_pages = json.loads(pages)
    if not isinstance(parsed_pages, list):
        raise ValueError

    page_list = _normalize_pages(parsed_pages)
    if not page_list:
        return []
    if len(set(page_list)) < LEVEL3_PAGE_LIMIT:
        raise ValueError
    return page_list

def _build_human_report(
    scan_url: str,
    duration_ms: int,
    baseline_run: bool,
    auth: dict[str, Any],
    navigation: list[dict[str, Any]],
    pages: list[dict[str, Any]],
) -> str:
    total_regressions = sum(len(page["regressions"]) for page in pages)
    captured_pages = sum(1 for page in pages if page["screenshot_captured"])
    auth_status = "Passed" if auth.get("success") else "Needs review"
    run_type = "Baseline refresh" if baseline_run else "Baseline comparison"

    lines = [
        "# Level 3 Autonomous Design Audit Report",
        "",
        f"- Target: {scan_url}",
        f"- Run type: {run_type}",
        f"- Duration: {duration_ms} ms",
        f"- Authentication: {auth_status} - {auth.get('message', 'No authentication details recorded.')}",
        f"- Pages configured: {len(pages)}",
        f"- Pages captured: {captured_pages}",
        f"- Regressions found: {total_regressions}",
        "",
        "## Authentication Evidence",
        "",
        f"- Attempted: {auth.get('attempted')}",
        f"- Credential injection: {auth.get('credentials_injected')}",
        f"- Submitted login form: {auth.get('submitted')}",
        f"- Redirect observed: {auth.get('redirected')}",
        f"- Start URL: {auth.get('start_url') or 'n/a'}",
        f"- Final URL: {auth.get('final_url') or 'n/a'}",
        "",
        "## Navigation Evidence",
        "",
    ]

    for item in navigation:
        status = "captured" if item.get("screenshot_captured") else "failed"
        http_status = item.get("http_status")
        status_detail = f", HTTP {http_status}" if http_status else ""
        error_detail = f" - {item.get('error')}" if item.get("error") else ""
        lines.append(f"- {item.get('path')}: {status}{status_detail} ({item.get('url')}){error_detail}")

    lines.extend(["", "## Page Findings", ""])
    for page in pages:
        lines.append(f"### {page['path']}")
        if not page["screenshot_captured"]:
            lines.append("- Screenshot capture failed.")
        elif not page["regressions"]:
            lines.append("- No visual regressions detected.")
        else:
            for regression in page["regressions"]:
                lines.append(
                    "- "
                    f"{regression['severity'].upper()} {regression['type']}: "
                    f"{regression['description']} "
                    f"(region: {regression['affected_region']}, "
                    f"diff: {regression['pixel_diff_pct']:.2f}%, "
                    f"confidence: {regression['confidence']}%)"
                )
        if page["dynamic_content_filtered"]:
            lines.append(
                "- Dynamic content filtered: "
                + "; ".join(page["dynamic_content_filtered"])
            )
        lines.append("")

    return "\n".join(lines).strip() + "\n"

@router.post("/scan")
async def level3_scan(
    url: str = Form(...),
    username: str = Form(""),
    password: str = Form(""),
    pages: str = Form(""),  # Optional JSON array string. Blank means auto-discover.
    refresh_baseline: bool = Form(False),
):
    """
    Autonomously scans a web application by authenticating, capturing screenshots 
    of specified pages, comparing against baselines, and verifying differences with Gemini.
    """
    start_time = time.time()
    try:
        page_list = _parse_configured_pages(pages)
    except (ValueError, json.JSONDecodeError):
        logger.warning(f"Failed parsing pages list parameter: {pages}")
        raise HTTPException(
            400,
            f"pages must be blank for auto-discovery or a JSON array with at least {LEVEL3_PAGE_LIMIT} unique path strings",
        )

    if not url.startswith("http"):
        raise HTTPException(400, "url must start with http:// or https://")

    site_slug = get_slug(url)
    baselines_dir = os.path.join(BASELINES_DIR, site_slug)
    os.makedirs(baselines_dir, exist_ok=True)
    
    # 1. Capture current screenshots
    logger.info(f"Triggering autonomous browser scan for {url}")
    capture_result = await capture_screenshots(url, username, password, page_list, site_slug)
    screenshots = capture_result["screenshots"]
    auth_result = capture_result["auth"]
    navigation_result = capture_result["navigation"]
    page_list = capture_result.get("pages") or []
    
    scan_pages = []
    baseline_run_flag = False
    
    for page_path in page_list:
        captured_file = screenshots.get(page_path)
        if not captured_file or not os.path.exists(captured_file):
            logger.warning(f"Could not load screenshot for page path: {page_path}")
            scan_pages.append({
                "path": page_path,
                "screenshot_captured": False,
                "dynamic_content_filtered": [],
                "regressions": [{
                    "type": "Layout Break",
                    "severity": "high",
                    "description": "Failed to navigate or capture screenshot of this page",
                    "pixel_diff_pct": 100.0,
                    "affected_region": "Full Page",
                    "confidence": 100
                }]
            })
            continue
            
        page_slug = get_slug(page_path) if page_path != "/" else "root"
        baseline_file = os.path.join(baselines_dir, f"{page_slug}.png")
        diff_file = os.path.join(CAPTURED_DIR, site_slug, f"{page_slug}_diff.png")
        
        # 2. Baseline creation/refresh logic
        if refresh_baseline or not os.path.exists(baseline_file):
            logger.info(f"Saving baseline for {page_path} to {baseline_file}")
            shutil.copy2(captured_file, baseline_file)
            baseline_run_flag = True
            scan_pages.append({
                "path": page_path,
                "screenshot_captured": True,
                "dynamic_content_filtered": [],
                "regressions": []
            })
        else:
            # 3. Compare with baseline
            pixel_diff_pct, affected_region = compare_screenshots(baseline_file, captured_file, diff_file)
            
            if pixel_diff_pct <= 0.05:
                logger.info(f"Page {page_path} is visually identical (diff pct {pixel_diff_pct}%)")
                scan_pages.append({
                    "path": page_path,
                    "screenshot_captured": True,
                    "dynamic_content_filtered": [],
                    "regressions": []
                })
            else:
                # Visual difference detected -> validate with Gemini
                logger.info(f"Visual difference of {pixel_diff_pct}% found on {page_path}. Querying Gemini...")
                try:
                    with open(baseline_file, "rb") as f_base:
                        baseline_bytes = f_base.read()
                    with open(captured_file, "rb") as f_cur:
                        current_bytes = f_cur.read()
                        
                    prompt = L3_COMPARE_PROMPT.format(page_path=page_path, diff_pct=pixel_diff_pct)
                    parts = [
                        image_part(baseline_bytes, "image/png"),
                        image_part(current_bytes, "image/png"),
                        {"text": prompt}
                    ]
                    
                    raw = await call_gemini(parts)
                    cleaned = clean_json(raw)
                    validated_result = json.loads(cleaned)
                    
                    dynamic_filtered = validated_result.get("dynamic_content_filtered", [])
                    regressions = validated_result.get("regressions", [])
                    
                    # Ensure correct pixel diff percent is set in the regressions list
                    for r in regressions:
                        r["pixel_diff_pct"] = pixel_diff_pct
                        
                    scan_pages.append({
                        "path": page_path,
                        "screenshot_captured": True,
                        "dynamic_content_filtered": dynamic_filtered,
                        "regressions": regressions
                    })
                except Exception as e:
                    logger.error(f"Fallback triggered: Gemini comparison failed for {page_path}: {str(e)}")
                    # Fallback if Gemini check fails
                    scan_pages.append({
                        "path": page_path,
                        "screenshot_captured": True,
                        "dynamic_content_filtered": [],
                        "regressions": [{
                            "type": "Layout Break",
                            "severity": "medium",
                            "description": f"Visual difference of {pixel_diff_pct}% detected. Gemini review failed: {str(e)}",
                            "pixel_diff_pct": pixel_diff_pct,
                            "affected_region": affected_region,
                            "confidence": 80
                        }]
                    })
                    
    duration_ms = int((time.time() - start_time) * 1000)
    logger.info(f"Completed autonomous scan in {duration_ms}ms")
    report_markdown = _build_human_report(
        url,
        duration_ms,
        baseline_run_flag,
        auth_result,
        navigation_result,
        scan_pages,
    )
    report_file = os.path.join(CAPTURED_DIR, site_slug, "level3_report.md")
    os.makedirs(os.path.dirname(report_file), exist_ok=True)
    with open(report_file, "w", encoding="utf-8") as f:
        f.write(report_markdown)
    
    return JSONResponse({
        "baseline_run": baseline_run_flag,
        "scan_url": url,
        "duration_ms": duration_ms,
        "auth": auth_result,
        "navigation": navigation_result,
        "report_markdown": report_markdown,
        "report_path": report_file,
        "pages": scan_pages
    })
