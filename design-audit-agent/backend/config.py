import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"

# File directories for Level 3 scans and comparisons
BASELINES_DIR = os.getenv("BASELINES_DIR", "baselines")
CAPTURED_DIR = os.getenv("CAPTURED_DIR", "captured")
