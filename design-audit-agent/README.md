# Design Audit Agent

AI-powered UI/UX regression testing with three levels of automation.

## Prerequisites

- Python 3.11+
- Node.js 18+
- A free Gemini API key → https://aistudio.google.com/app/apikey

---

## 1. Get your free Gemini API key

1. Go to https://aistudio.google.com/app/apikey
2. Sign in with Google
3. Click **Create API key**
4. Copy the key

---

## 2. Backend setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Create .env from template
cp .env.example .env

# Paste your Gemini API key into .env
# GEMINI_API_KEY=AIza...

# Start backend
python main.py
# → Running on http://localhost:8000
```

---

## 3. Frontend setup

```bash
cd frontend

npm install

npm run dev
# → Running on http://localhost:5173
```

---

## 4. Open the app

Visit http://localhost:5173

Select Level 1, 2, or 3 and start auditing.

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/level1/analyze` | Single screenshot audit |
| POST | `/api/level2/compare` | Before/after regression diff |
| POST | `/api/level3/scan` | Autonomous scan simulation |
| GET | `/api/health` | Health check + key status |

Interactive docs: http://localhost:8000/docs

---

## Project Structure

```
design-audit-agent/
├── backend/
│   ├── main.py          # FastAPI app + Gemini integration
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── App.tsx          # Level selector shell
    │   ├── pages/
    │   │   ├── Level1.tsx   # Single page audit UI
    │   │   ├── Level2.tsx   # Before/after regression UI
    │   │   └── Level3.tsx   # Autonomous scan UI
    │   ├── components/
    │   │   └── shared.tsx   # Reusable UI components
    │   ├── hooks/
    │   │   └── useApi.ts    # API client
    │   └── types/
    │       └── index.ts     # TypeScript types
    ├── package.json
    ├── vite.config.ts
    └── tailwind.config.js
```

---

## Gemini Free Tier Limits

- 15 requests/minute
- 1,500 requests/day
- 1M tokens/minute

More than sufficient for development and hiring challenge submission.

---

## Extending to Production (Level 3)

Level 3 currently simulates browser automation via the LLM. To wire real screenshot capture:

1. Install Playwright: `pip install playwright && playwright install chromium`
2. Add a `capture_screenshots()` function in `main.py` using `async_playwright`
3. Replace the simulated prompt with real pixel-diff logic (e.g. `Pillow` + `imagehash`)
4. Store baselines in a versioned folder: `baselines/{site_hash}/{page_hash}/latest.png`
