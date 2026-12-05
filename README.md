# Frameshift — Screenshot-to-Code Platform

Turn UI screenshots into clean, responsive frontend code using a custom-trained **YOLO** UI element detector, an XY-cut layout engine, and a live interactive code & preview playground.

<img width="1897" height="876" alt="Screenshot 2026-12-04 214420" src="https://github.com/user-attachments/assets/1cb1c298-39f0-42c7-8dbf-271730985c63" />


## Features

- **YOLO UI Detection (`onnxruntime` / PyTorch)** — Detects 40 UI component classes (`navbar`, `sidebar`, `heading`, `button`, `input`, `search_field`, `card`, `table`, `badge`, `avatar`, `chart`, `pagination`, `modal`, and more) from uploaded PNG, JPEG, WebP, or SVG screenshots.
- **Interactive Bounding-Box Review** — Inspect detected elements directly on your screenshot, edit labels, remove false positives, or draw boxes manually before generating code.
- **Multi-Framework & Multi-Language Output** — Choose your stack before generation:
  - **React** (TypeScript / JavaScript)
  - **Next.js App Router** (TypeScript / JavaScript)
  - **Vue 3** (`<script setup>`, TypeScript / JavaScript)
  - **Angular** (Standalone component, TypeScript)
  - **HTML + CSS / SCSS**
  - Styling options: **CSS**, **SCSS**, **Tailwind-ready**, and **Styled Components**
- **Responsive Layout & Visual Sampling** — Builds a containment tree and uses recursive XY-cut layout (flexbox stacks & rows with automatic mobile wrapping), samples colours, borders, and corner radii directly from the screenshot, and embeds cropped image/icon assets.
- **Live Split-Screen Playground** — Edit generated code with syntax highlighting, formatting, undo/redo, live desktop/tablet/mobile preview, and element inspection.
- **One-Click Export** — Download a ZIP archive, copy source files, or open directly in CodeSandbox or StackBlitz.
- **Account Authentication** — Built-in sign-up and sign-in endpoints using SQLite, salted `scrypt` password hashing, and HMAC-SHA256 signed session tokens.
- **Optional OCR** — Enable `ENABLE_OCR=true` with RapidOCR to extract real text from buttons, headings, and labels.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 8, Radix UI, Motion |
| **Backend** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, Pillow, NumPy |
| **Vision / Inference** | ONNX Runtime (`onnxruntime`), optional Ultralytics YOLO (`.pt`), optional RapidOCR |
| **Auth & Storage** | SQLite + `scrypt` + HMAC tokens (backend), `localStorage` workspace persistence (frontend) |
| **Hosting & CI** | Vercel (frontend), Render (backend), Docker, GitHub Actions |

---

## Project Structure

```text
.
├── public/                   # Brand favicons (favicon.svg, favicon.png)
├── src/
│   ├── components/
│   │   ├── dashboard/        # Real generation activity chart
│   │   ├── editor/           # Code editor & syntax-highlighted viewer
│   │   ├── export/           # ZIP, Clipboard, CodeSandbox, StackBlitz export modal
│   │   ├── home/             # Hero, live conversion demo, FAQ
│   │   ├── layout/           # Navbar, Footer, Logo, Command Palette, Sign In, Shortcuts
│   │   ├── studio/           # Screenshot upload studio, YOLO bounding-box editor
│   │   └── workspace/        # Explorer, CodePanel, PreviewPanel, workspace state
│   ├── lib/                  # Backend API client, detection helpers, store, formatter, linter
│   └── pages/                # Home, Playground, Dashboard, NotFound
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI routes, CORS, GZip, security headers, concurrency guard
│   │   ├── detector.py       # ONNX Runtime & Ultralytics YOLO inference (v5 / v8 / v10 / e2e)
│   │   ├── codegen.py        # Containment tree, XY-cut layout, colour/radius sampler, code emitter
│   │   ├── auth.py           # SQLite + scrypt user auth & signed bearer tokens
│   │   ├── ocr.py            # Optional RapidOCR text extraction
│   │   ├── imaging.py        # Safe image decoding & upload/pixel limits
│   │   ├── ratelimit.py      # Sliding-window per-IP rate limiter
│   │   ├── schemas.py        # Pydantic request/response schemas
│   │   └── config.py         # Environment variable configuration
│   ├── models/               # Place best.onnx (or best.pt) here for local runs (gitignored)
│   ├── scripts/
│   │   └── export_onnx.py    # Export trained YOLO .pt checkpoint -> .onnx
│   ├── tests/                # Pytest test suite (45 tests)
│   ├── Dockerfile            # Non-root production container
│   └── requirements.txt      # Lightweight runtime deps (~250 MB peak RAM on Render)
├── render.yaml               # Render Blueprint for backend deployment
├── vercel.json               # Vercel Vite & SPA rewrite configuration
└── .github/workflows/ci.yml  # GitHub Actions CI (backend pytest + frontend build)
```

---

## Local Development

### Prerequisites

- **Node.js 22+** and **npm**
- **Python 3.11+**
- A trained YOLO model (`best.onnx` recommended, or `best.pt`)

### 1. Export Your `.pt` Model to `.onnx` (One-Time)

ONNX Runtime uses ~250 MB peak RAM (compared to >600 MB for PyTorch) so it runs fast on CPU and fits Render's 512 MB free tier.

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements-torch.txt
python scripts/export_onnx.py path/to/your/best.pt --out models/best.onnx
```

### 2. Start the Backend

```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Verify at `http://127.0.0.1:8000/health` (API docs at `http://127.0.0.1:8000/docs`).

### 3. Start the Frontend

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:8443/`.

### 4. Run Tests & Production Build

```bash
# Backend tests (45 tests)
cd backend && pytest tests -v

# Frontend typecheck & build
npx tsc --noEmit
npm run build
```
<img width="1024" height="540" alt="image" src="https://github.com/user-attachments/assets/1f4897bb-6e8c-4ea2-b3bc-5c3c66d08255" />

---

## API Reference

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` / `HEAD` | `/health` | Service status, loaded model name, runtime, class count, and OCR status |
| `GET` | `/api/model` | Detailed metadata for the loaded YOLO model |
| `POST` | `/api/detect` | Multipart `file` upload → returns `{ detections: { canvas, elements }, model, inference_ms, ocr }` |
| `POST` | `/api/generate` | Multipart `file`, optional JSON `detections`, plus `framework`, `language`, `styling` → returns `{ html, react, css, files, entry, detections, stats }` |
| `POST` | `/api/auth/register` | Create an account (`{ name, email, password }`) → returns `{ token, user }` |
| `POST` | `/api/auth/login` | Sign in (`{ email, password }`) → returns `{ token, user }` |
| `GET` | `/api/auth/me` | Verify `Authorization: Bearer <token>` and return the active user |

---

## Environment Variables

### Frontend (`.env` / Vercel)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Public URL of the deployed FastAPI backend (no trailing slash) |

### Backend (`backend/.env` / Render)

| Variable | Default | Description |
| --- | --- | --- |
| `MODEL_URL` | *(empty)* | Direct download URL to `best.onnx` (auto-downloaded at startup if no local model exists) |
| `YOLO_MODEL_PATH` | *(auto-detect `models/`)* | Explicit path to a local `.onnx` or `.pt` file |
| `CLASS_NAMES` | *(from model metadata)* | Comma-separated class name override |
| `CORS_ORIGINS` | Local dev ports | Comma-separated allowed frontend origins (set to your Vercel URL in production) |
| `CORS_ORIGIN_REGEX` | *(empty)* | Optional regex for Vercel preview deployment URLs |
| `AUTH_SECRET` | *(auto-generated)* | Secret key for signing auth tokens (auto-generated on Render via `render.yaml`) |
| `AUTH_DB_PATH` | `data/frameshift.db` | Path to SQLite user database |
| `CONF_THRESHOLD` | `0.25` | YOLO confidence threshold |
| `IOU_THRESHOLD` | `0.45` | YOLO NMS IoU threshold |
| `ENABLE_OCR` | `false` | Set `true` (with `requirements-ocr.txt`) to extract text via RapidOCR |
| `RATE_LIMIT_PER_MINUTE` | `30` | Per-IP rate limit for vision and auth endpoints (`0` disables) |

---

## Deployment (GitHub + Render + Vercel)

### 1. Host Your ONNX Weights on GitHub Releases

Large model weights (`*.pt`, `*.onnx`) are excluded from Git commits via `.gitignore`.
1. Open your GitHub repository → **Releases** → **Draft a new release** (e.g., tag `v1.0.0`).
2. Attach `backend/models/best.onnx` as a release asset and publish.
3. Copy the asset's direct download URL (`https://github.com/<user>/<repo>/releases/download/v1.0.0/best.onnx`).

### 2. Deploy Backend on Render

1. Open [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint**.
2. Connect this repository — Render reads `render.yaml` automatically.
3. Set `MODEL_URL` to your GitHub Release asset link and `CORS_ORIGINS` to your Vercel domain.
4. Once live, verify `https://<your-service>.onrender.com/health` reports `"status": "ok"`.

### 3. Deploy Frontend on Vercel

1. Import this repository at [vercel.com/new](https://vercel.com/new) (`vercel.json` configures Vite and SPA rewrites automatically).
2. Add environment variable `VITE_API_BASE_URL=https://<your-service>.onrender.com`.
3. Deploy, then paste your final `https://<your-app>.vercel.app` URL into Render's `CORS_ORIGINS`.

### Docker (Optional)

```bash
cd backend
docker build -t frameshift-api .
docker run -p 8000:8000 -e MODEL_URL="https://..." frameshift-api
```

---

## License

MIT
