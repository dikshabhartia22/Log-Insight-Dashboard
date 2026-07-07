# 🔍 Log Insight — AI-Powered Log Analyzer

> Turn raw logs into actionable insights with AI-driven error detection, grouping, and step-by-step root cause analysis.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite)](https://vitejs.dev/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express)](https://expressjs.com/)

---

## ✨ Features

| Feature | Details |
|---|---|
| **Multi-format parsing** | 25+ log formats: Apache, Nginx, JSON, Syslog, Docker, K8s, Java, Python, Go, MySQL, Postgres, IIS, HAProxy, and more |
| **ZIP archive support** | Upload `.zip` files containing multiple log files; each is parsed individually |
| **Error grouping** | Levenshtein distance clustering with variable template normalization (IPs, UUIDs, timestamps) |
| **AI analysis** | Gemini 1.5 Flash/Pro or GPT-4o-mini/GPT-4o — structured descriptions, impact, severity, root cause, and solutions |
| **Privacy-first** | All log data stays in-browser; backend is a thin API-key proxy, zero log storage |
| **Error timeline** | Recharts `ComposedChart` with stacked bars, time bucketing (1m/5m/1h), and range brush |
| **Severity breakdown** | Donut chart with percentage breakdown |
| **Filterable cards** | Full-text search, severity filters, expandable cards with AI analysis and raw log viewer |
| **Multi-format export** | HTML (styled shareable report), CSV, XML |
| **Dark theme** | Custom design system — glassmorphism cards, animated counters, smooth micro-animations |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (React + Vite)                    │
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌───────────────────┐  │
│  │  FileUpload  │    │  Log Parser  │    │  Dashboard        │  │
│  │  Zone (UI)   │───▶│  Engine      │───▶│  (Charts+Cards)   │  │
│  │  Multi/ZIP   │    │  25+ formats │    │  Recharts+Zustand │  │
│  └──────────────┘    └──────────────┘    └───────────────────┘  │
│                             │                      │             │
│                      ┌──────┴──────┐        ┌─────┴──────┐      │
│                      │  Error      │        │  Export    │      │
│                      │  Grouper    │        │  HTML/CSV  │      │
│                      │ (Levenshtein│        │  XML       │      │
│                      └──────┬──────┘        └────────────┘      │
│                             │                                    │
│                      ┌──────▼──────┐                            │
│                      │  AI Analysis│                            │
│                      │  Service    │──────────────┐             │
│                      │  Zod+Retry  │              │             │
│                      └─────────────┘              │             │
└──────────────────────────────────────────────────-│─────────────┘
                                                    │ API Key Proxy
                                         ┌──────────▼──────────┐
                                         │   Express Server     │
                                         │   (Rate Limited)     │
                                         └──────────┬──────────┘
                                                    │
                                   ┌────────────────┴───────────────┐
                                   │                                 │
                            ┌──────▼─────┐                  ┌───────▼────┐
                            │  Gemini    │                  │  OpenAI    │
                            │  1.5 Flash │                  │  GPT-4o    │
                            └────────────┘                  └────────────┘
```

### Key Technical Decisions

#### 1. Privacy-First API Key Proxy
Log data never persists beyond the browser session. The Express backend only proxies AI API calls — it injects API keys (stored as env vars) and forwards the request. Users can also use "bring your own key" mode (stored in `localStorage` only).

#### 2. Parser Pipeline (ETL)
```
Raw File → Format Detector → Token Extractor → LogNormalizer → ParsedLogEntry[]
```
The `FormatDetector` samples the first 20 lines and runs each of the 25+ format regexes against them — the first regex matching ≥2 lines wins.

#### 3. Levenshtein Error Clustering
After parsing, errors are clustered using Levenshtein string distance on normalized templates (IPs, UUIDs, timestamps, and numeric IDs are replaced with placeholders). A 72% similarity threshold groups "the same error with different request IDs" into one card.

#### 4. Zod-Validated AI Responses
LLM responses are inherently unpredictable. We use a Zod schema to validate the JSON response before it hits the UI. If validation fails, the request retries with exponential backoff (up to 3 attempts).

#### 5. Provider Abstraction
The `AISettings` interface and provider-specific adapters mean swapping from Gemini to OpenAI is a settings change — zero component code changes.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- A Gemini API key ([get one free](https://aistudio.google.com/)) or OpenAI API key

### Local Development

```bash
# Clone
git clone https://github.com/yourusername/log-insight-dashboard.git
cd log-insight-dashboard

# Install frontend deps
npm install

# Install backend deps
cd server && npm install && cd ..

# Start frontend (http://localhost:5173)
npm run dev

# In another terminal, start backend (http://localhost:3001)
cd server && npm run dev
```

**API Key Configuration:**
- Open the app → click the ⚙️ Settings icon (top-right)
- Paste your Gemini or OpenAI API key
- Keys are stored in `localStorage` only — never sent to our servers

### Using the Backend Proxy

```bash
# Copy env template
cp .env.example server/.env

# Edit server/.env and add your keys:
# GEMINI_API_KEY=AIza...
# OPENAI_API_KEY=sk-...

# In Settings panel: toggle "Use proxy" on
```

---

## 🐳 Docker

```bash
# Copy env and fill in keys
cp .env.example .env

# Build and run both services
docker-compose up --build

# App available at http://localhost:5173
```

---

## 📁 Project Structure

```
log-insight-dashboard/
├── src/
│   ├── components/          # Shared UI (Navbar, SeverityBadge, AnimatedCounter)
│   ├── features/
│   │   ├── upload/          # FileUploadZone, fileProcessor (ZIP + multi-file)
│   │   ├── parser/          # PatternRegistry, LogNormalizer, ErrorGrouper
│   │   ├── analysis/        # AnalysisService (Gemini + OpenAI + proxy)
│   │   ├── dashboard/       # MetricsGrid, ErrorTimeline, ErrorCard, SettingsPanel
│   │   └── export/          # exportService (HTML/CSV/XML)
│   ├── store/               # Zustand (logStore, settingsStore)
│   ├── types/               # log.types.ts (ParsedLogEntry, ErrorGroup, etc.)
│   ├── utils/               # metrics.ts (timeline bucketing, number formatting)
│   └── pages/               # DashboardPage
│
├── server/
│   └── src/index.ts         # Express API proxy (rate-limited, CORS, helmet)
│
├── public/samples/          # Sample log files for demo
├── docker-compose.yml
├── nginx.conf
└── .env.example
```

---

## 🛠️ Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Build | Vite 6 + React 18 + TypeScript | Fast HMR, strict typing |
| Styling | Tailwind CSS v3 | Utility-first, zero runtime |
| State | Zustand + Immer | Lightweight, no boilerplate |
| Charts | Recharts | Composable, SVG-based |
| Animation | Framer Motion | Production-quality motion |
| ZIP parsing | JSZip | Client-side, no server roundtrip |
| Validation | Zod | Runtime type safety on AI responses |
| AI | Google Generative AI SDK + OpenAI SDK | Multi-provider flexibility |
| Backend | Express 4 + TypeScript | Minimal API proxy |
| Security | Helmet + express-rate-limit | Production-ready hardening |

---

## 📊 Supported Log Formats

Apache Access · Apache Error · Nginx · JSON · JSON Lines (NDJSON) · Syslog (RFC 3164/5424) · Windows Event Log · Docker · Kubernetes (glog) · Python Traceback · Java Exception (Log4j/Logback) · Node.js Error · Go Panic · Spring Boot · Rails · IIS · HAProxy · MySQL Error · PostgreSQL Error · CSV · Generic (fallback)

---

## 🔒 Security & Privacy

- **No log data is stored** — everything is processed in-memory in the browser
- **API keys** are stored in `localStorage` only, or injected via server env vars through the proxy
- The Express backend uses `helmet` for security headers and `express-rate-limit` (20 req/min per IP)
- CORS is restricted to `CLIENT_ORIGIN` env var

---

## 📝 License

MIT © 2025
