import base64
import re
import json
import httpx
import logging
from fastapi import HTTPException
from config import GEMINI_API_KEY, GEMINI_URL

logger = logging.getLogger("design_audit.gemini")

def clean_json(text: str) -> str:
    """Removes markdown code fences and extracts the outer JSON object."""
    # Strip basic markdown blocks
    text = re.sub(r"```json\s*", "", text)
    text = re.sub(r"```\s*", "", text)
    text = text.strip()
    
    # Fallback: find the first '{' and last '}' to extract JSON text
    first_brace = text.find("{")
    last_brace = text.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        text = text[first_brace:last_brace + 1]
        
    return text

async def call_gemini(parts: list, max_tokens: int = 8192) -> str:
    """Sends requests to the Gemini API."""
    if not GEMINI_API_KEY:
        logger.error("GEMINI_API_KEY is missing from environment/configuration")
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY not set in .env")

    payload = {
        "contents": [{"parts": parts}],
        "generationConfig": {
            "maxOutputTokens": max_tokens,
            "temperature": 0.2,
        },
    }

    logger.info(f"Calling Gemini API with {len(parts)} content parts...")
    async with httpx.AsyncClient(timeout=60.0) as client:
        res = await client.post(
            f"{GEMINI_URL}?key={GEMINI_API_KEY}",
            json=payload,
        )

    if res.status_code != 200:
        logger.error(f"Gemini API request failed with status {res.status_code}: {res.text}")
        raise HTTPException(status_code=res.status_code, detail=res.text)

    try:
        data = res.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return text
    except (KeyError, IndexError, json.JSONDecodeError) as e:
        logger.error(f"Failed to parse response structure from Gemini API: {str(e)}")
        raise HTTPException(status_code=502, detail="Invalid response format from Gemini API")

def image_part(file_bytes: bytes, mime_type: str) -> dict:
    """Formats file bytes into the inlineData structure required by the Gemini API."""
    return {
        "inlineData": {
            "mimeType": mime_type,
            "data": base64.b64encode(file_bytes).decode(),
        }
    }
