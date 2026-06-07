import sys
import asyncio
import logging

# CRITICAL Windows fix: Force ProactorEventLoop to support subprocesses (needed by Playwright)
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from config import GEMINI_API_KEY
from routes.level1 import router as level1_router
from routes.level2 import router as level2_router
from routes.level3 import router as level3_router

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout)
    ]
)
logger = logging.getLogger("design_audit.main")

app = FastAPI(title="Design Audit Agent", version="1.0.0")

# CORS configurations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(level1_router, prefix="/api")
app.include_router(level2_router, prefix="/api")
app.include_router(level3_router, prefix="/api")

@app.get("/api/health")
async def health():
    """Service health check endpoint."""
    return {"status": "ok", "gemini_key_set": bool(GEMINI_API_KEY)}

if __name__ == "__main__":
    logger.info("Starting production-grade Design Audit Agent server...")
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
