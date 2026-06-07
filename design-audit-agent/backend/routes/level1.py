import json
import logging
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from utils.gemini import call_gemini, image_part, clean_json

logger = logging.getLogger("design_audit.routes.level1")

router = APIRouter(prefix="/level1", tags=["Level 1 - Single Page Audit"])

L1_PROMPT = """You are a senior UX auditor. Analyze this UI screenshot and identify design issues across five principles:
Visual Hierarchy, Contrast (WCAG AA), Spacing, Alignment, Consistency.

Return ONLY valid JSON — no markdown fences, no prose before or after:
{
  "findings": [
    {
      "principle": "<Visual Hierarchy|Contrast (WCAG AA)|Spacing|Alignment|Consistency>",
      "severity": "<critical|high|medium|low|info>",
      "location": "<specific location, e.g. 'top navigation bar, left side'>",
      "issue": "<one sentence describing exactly what is wrong, reference visible elements>",
      "recommendation": "<specific actionable fix with measurements or values where applicable>",
      "confidence": <integer 0-100>
    }
  ]
}

Rules:
- Minimum 3 findings, maximum 8
- Only report things actually visible in the image — zero hallucinations
- critical = WCAG failure or complete hierarchy collapse
- high = significant UX degradation
- Cite hex values or pixel estimates where visible
- location must be a real area visible in the screenshot"""

@router.post("/analyze")
async def level1_analyze(image: UploadFile = File(...)):
    """Analyze a single screenshot across five UX principles using Gemini."""
    allowed = {"image/png", "image/jpeg", "image/webp"}
    if image.content_type not in allowed:
        logger.warning(f"Rejected unsupported file type for Level 1: {image.content_type}")
        raise HTTPException(400, f"Unsupported file type: {image.content_type}")

    logger.info(f"Level 1: Received image '{image.filename}' of type {image.content_type}")
    file_bytes = await image.read()
    parts = [image_part(file_bytes, image.content_type), {"text": L1_PROMPT}]

    raw = await call_gemini(parts)
    cleaned = clean_json(raw)
    try:
        result = json.loads(cleaned)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parsing error for Level 1 model response: {str(e)}. Raw output: {raw}")
        raise HTTPException(500, f"Model returned invalid JSON structure: {raw[:300]}")

    return JSONResponse(result)
