import json
import logging
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from utils.gemini import call_gemini, image_part, clean_json

logger = logging.getLogger("design_audit.routes.level2")

router = APIRouter(prefix="/level2", tags=["Level 2 - Before/After Regression"])

L2_PROMPT = """You are a senior UX regression analyst. The FIRST image is the BASELINE (before). The SECOND image is the CURRENT state (after).

Compare them and identify all visual differences.

Return ONLY valid JSON — no markdown, no prose:
{
  "verdict": "<one-line overall verdict>",
  "net_direction": "<improvement|regression|mixed|neutral>",
  "diffs": [
    {
      "element": "<element name, e.g. 'Primary CTA button'>",
      "location": "<location on page>",
      "type": "<improvement|regression|neutral>",
      "change": "<what changed — include hex values and px measurements where visible>",
      "hex_before": "<6-digit hex or null>",
      "hex_after": "<6-digit hex or null>",
      "accessibility_flag": <true|false>,
      "ux_impact": "<user experience impact of this change>",
      "confidence": <integer 0-100>
    }
  ]
}

Rules:
- Minimum 5 diffs
- regression = objectively worse UX (contrast drop, smaller tap target, lost affordance)
- improvement = measurably better UX
- Set accessibility_flag=true for contrast drops, font size reductions, spacing compression
- No hallucinations — only visible differences"""

@router.post("/compare")
async def level2_compare(
    baseline: UploadFile = File(...),
    current: UploadFile = File(...),
):
    """Compare two screenshots (before and after) to determine visual regressions and improvements."""
    for f in [baseline, current]:
        if f.content_type not in {"image/png", "image/jpeg", "image/webp"}:
            logger.warning(f"Rejected unsupported file type: {f.content_type}")
            raise HTTPException(400, f"Unsupported file type: {f.content_type}")

    logger.info(f"Level 2: Comparing baseline '{baseline.filename}' with current '{current.filename}'")
    baseline_bytes = await baseline.read()
    current_bytes = await current.read()

    parts = [
        image_part(baseline_bytes, baseline.content_type),
        image_part(current_bytes, current.content_type),
        {"text": L2_PROMPT},
    ]

    raw = await call_gemini(parts)
    cleaned = clean_json(raw)
    try:
        result = json.loads(cleaned)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error for Level 2 model response: {str(e)}. Raw output: {raw}")
        raise HTTPException(500, f"Model returned invalid JSON structure: {raw[:300]}")

    return JSONResponse(result)
