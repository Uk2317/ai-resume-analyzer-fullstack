# ResumeIQ — AI Resume Analyzer & Job Matcher

A production-style **full stack + AI** application that parses a resume (PDF / DOCX / TXT),
scores it against ATS-style criteria, predicts the most likely job role with a machine
learning classifier, and ranks how well it matches every job description in the database.

A complete vertical slice of a modern product: React on the front, Node/Express in the middle,
a Python ML service behind it and SQL underneath — **React, Node.js, Python, SQL and AI/ML**.

![Dashboard](docs/screenshots/02-dashboard.jpg)

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [How the AI/ML part works](#how-the-aiml-part-works)
- [Database schema](#database-schema)
- [Project structure](#project-structure)
- [Testing the pipeline](#testing-the-pipeline)
- [Roadmap](#roadmap)

---

## Features

| Area | What it does |
| --- | --- |
| **Resume parsing** | PDF (`pypdf`), DOCX (`python-docx`) and plain text. Extracts email, phone, LinkedIn, GitHub, sections, bullet count, word count and years of experience from date ranges. |
| **Skill extraction** | 107 canonical skills in 6 categories (Frontend / Backend / Database / AI-ML / DevOps / Soft skills), 106 aliases for normalisation (`reactjs` → React, `postgres` → PostgreSQL) and 36 implication rules (`PostgreSQL` ⇒ SQL, `scikit-learn` ⇒ Machine Learning). |
| **ATS quality score** | Eight weighted criteria — length, contact details, standard sections, skills coverage, action verbs, quantified impact, readability, keyword hygiene. Every point is traceable, and each failing criterion returns a concrete fix. |
| **Role prediction (ML)** | TF-IDF + Logistic Regression classifier trained on role profiles. Returns top-5 roles with confidence percentages. |
| **Job matching** | Weighted blend of skill coverage (60%), TF-IDF cosine similarity (25%) and keyword density (15%). Returns matched skills, missing skills, bonus skills and a verdict. |
| **Learning roadmap** | Missing skills are converted into specific next actions ("Build 2 React apps: a CRUD dashboard…"). |
| **Auth & persistence** | JWT auth with bcrypt password hashing. Every resume, analysis payload and match is stored in SQLite with foreign keys and indexes. |
| **Dashboard** | KPI cards, top-skill distribution, role mix, ranked job matches — all computed with SQL aggregates. |

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Recharts, custom CSS design system |
| Backend API | Node.js, Express, JWT (`jsonwebtoken`), bcrypt, Zod validation, multer uploads |
| ML service | Python 3, FastAPI, scikit-learn, pandas, pypdf, python-docx, joblib |
| Database | SQLite via `better-sqlite3` (schema is PostgreSQL-ready) |

---

## Architecture

```
┌────────────────────┐   /api/*    ┌──────────────────────┐   HTTP    ┌────────────────────────┐
│  React SPA (Vite)  │ ──────────► │  Express API  :4000  │ ────────► │  FastAPI ML :8001      │
│  localhost:5173    │ ◄────────── │  JWT · Zod · multer  │ ◄──────── │  parse · score · match │
└────────────────────┘             └──────────┬───────────┘           └────────────────────────┘
                                              │ SQL (better-sqlite3)
                                     ┌────────▼────────┐
                                     │  SQLite app.db  │
                                     │ users · jobs    │
                                     │ resumes·matches │
                                     └─────────────────┘
```

The browser only ever talks to the Vite origin; Vite proxies `/api` to Express, so there are
no CORS surprises in development.

---

## Screenshots

| Resume report | Analyze & upload |
| --- | --- |
| ![Report](docs/screenshots/03-resume-report.jpg) | ![Analyze](docs/screenshots/04-analyze.jpg) |

| Jobs | How it works |
| --- | --- |
| ![Jobs](docs/screenshots/05-jobs.jpg) | ![How it works](docs/screenshots/06-how-it-works.jpg) |

---

## Quick start

### Prerequisites

- Node.js 18+ (tested on Node 20)
- Python 3.10+ (tested on 3.13)

### 1. ML service (terminal 1)

```bash
cd ml-service
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8001
```

Interactive API docs: <http://localhost:8001/docs>
The role classifier trains automatically on first start and is written to
`ml/models/role_classifier.joblib` (generated, not committed).

### 2. API server (terminal 2)

```bash
cd server
npm install
cp .env.example .env             # optional, defaults work
npm run dev                      # http://localhost:4000/api
```

On first boot the server creates the SQLite database, applies `schema.sql` and seeds:

- demo user — **demo@resumeai.dev / Demo@123**
- 4 job descriptions (including a Full Stack + AI role)
- one sample resume, analyzed and matched against every job

### 3. Frontend (terminal 3)

```bash
cd client
npm install
npm run dev                      # http://localhost:5173
```

Open <http://localhost:5173>, sign in with the demo account (or register a new one) and
upload a resume.

> Tip: run all three with `npm run dev` from the repo root if you have `concurrently`
> available, or use three terminals — they are independent services.

---

## Environment variables

`server/.env` (see `server/.env.example`):

```ini
PORT=4000
JWT_SECRET=change-me-in-production
JWT_EXPIRES_IN=7d
ML_SERVICE_URL=http://127.0.0.1:8001
DATABASE_FILE=./data/app.db
CORS_ORIGIN=*
```

`ml-service` reads no secrets; configure with `uvicorn --port`.

---

## API reference

### Express API (`/api`)

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/auth/register` | Create account → `{ token, user }` |
| POST | `/auth/login` | Login → `{ token, user }` |
| GET | `/auth/me` | Current user |
| GET | `/jobs` | List jobs (`?search=`) |
| POST | `/jobs` | Create job (`title, company, description, required_skills[]`) |
| DELETE | `/jobs/:id` | Delete job + its matches |
| POST | `/resumes` | Upload resume (`multipart/form-data`, field `resume`) → analysis + matches |
| POST | `/resumes/analyze-text` | Analyze pasted text (`{ text, job_id? }`) |
| GET | `/resumes` | Analysis history with best match score |
| GET | `/resumes/:id` | Full stored report + matches |
| POST | `/resumes/:id/match` | Re-run matching (all jobs, or `{ job_id }`) |
| DELETE | `/resumes/:id` | Delete analysis |
| GET | `/analytics/overview` | Dashboard aggregates |
| GET | `/analytics/health` | Health of API, DB and ML service |

### ML service (FastAPI, port 8001)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/metrics` | Training metrics (CV accuracy, sample count) |
| POST | `/analyze` | `multipart` file + optional `job` JSON → full analysis |
| POST | `/analyze-text` | `{ text, job? }` → full analysis |
| POST | `/match` | `{ resume_text, job }` → match report only |
| POST | `/predict-role` | `{ text }` → role distribution |
| POST | `/train` | Retrain the classifier and refresh metrics |
| GET | `/skills` | The full skill taxonomy |

<details>
<summary>Example: analyze a resume with curl</summary>

```bash
# 1. login
TOKEN=$(curl -s -X POST http://localhost:4000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@resumeai.dev","password":"Demo@123"}' | jq -r .token)

# 2. upload
curl -X POST http://localhost:4000/api/resumes \
  -H "Authorization: Bearer $TOKEN" \
  -F "resume=@Rahul_Sharma_Resume.pdf"
```
</details>

---

## How the AI/ML part works

### 1. Skill extraction — taxonomy, not magic

`ml/skills.py` holds the taxonomy, aliases and an implication graph. Detection is regex
based with lookarounds so `C++`, `C#` and `.NET` behave correctly, and so `PostgreSQL`
does not falsely match `SQL`… but is then **inferred** to imply it.

```
detected        # literally written on the resume
implied         # logically follows (PostgreSQL ⇒ SQL, Redux ⇒ React ⇒ JavaScript)
skills          # union, surfaced in the UI with a marker
```

This keeps results explainable: for any skill you can answer *why* it was detected.

### 2. ATS quality score — weighted, explainable

| Criterion | Max |
| --- | --- |
| Resume length | 10 |
| Contact details (email / phone / LinkedIn / GitHub) | 10 |
| Standard sections | 15 |
| Technical skills coverage | 20 |
| Strong action verbs | 12 |
| Quantified impact | 13 |
| Readability & bullets | 10 |
| Keyword hygiene (filler phrases) | 10 |

Each criterion that scores under 75% produces a specific instruction instead of a vague warning.

### 3. Role classifier

- **Vectoriser**: TF-IDF, word 1-2 grams, sublinear TF
- **Model**: Logistic Regression (multinomial, `C=6`)
- **Training data**: synthetic samples generated from `data/job_profiles.json` — every role
  samples 45-100% of its core skills plus 0-3 noise skills borrowed from other roles, so the
  classes genuinely overlap.
- **Reported metric**: 4-fold cross-validated accuracy, printed by `python -m ml.train` and
  served at `GET /metrics`.

Why synthetic data? There is no public dataset of labelled resume-to-role pairs that can be
redistributed, so the training set is generated from `data/job_profiles.json`. Those role
profiles are the only input: edit the JSON and retrain, or point `build_dataset()` at a real
CSV — no other code changes.

### 4. Job matching

```
match_score = 0.60 × skill_coverage      (required skills found / required skills)
            + 0.25 × similarity_band     (TF-IDF cosine × 2.2, capped at 100)
            + 0.15 × keyword_density     (% of the JD's top TF-IDF terms in the resume)
```

Resume-to-JD cosine similarity normally sits between 0.05 and 0.45, so it is scaled into a
comparable 0-100 band before weighting — otherwise a 90% skill match could never score
above ~60. Weights live in one place (`ml/matcher.py`) and are documented in the UI.

---

## Database schema

```
users (id, name, email UNIQUE, password_hash, role, created_at)
  │
  ├── resumes (id, user_id → users, filename, raw_text, candidate_name, email, phone,
  │            predicted_role, role_confidence, quality_score, skill_count,
  │            experience_years, analysis_json, created_at)
  │      │
  │      └── matches (id, resume_id → resumes, job_id → jobs, score, verdict,
  │                   result_json, created_at, UNIQUE(resume_id, job_id))
  │
  └── jobs (id, title, company, location, description, required_skills JSON,
            created_by → users, created_at)
```

- `analysis_json` / `result_json` keep the full ML payload so historical reports stay
  reproducible even after scoring rules change.
- `ON DELETE CASCADE` on resumes removes their matches automatically.
- Indexes on `resumes(user_id)`, `matches(resume_id)`, `matches(job_id)`, `matches(score)`.

---

## Project structure

```
ai-resume-analyzer-fullstack/
├── client/                    # React + Vite SPA
│   ├── src/
│   │   ├── components/        # Layout, AnalysisReport, ScoreRing, Bars, SkillGroups…
│   │   ├── pages/             # Login, Dashboard, Analyze, Resumes, ResumeDetail, Jobs, HowItWorks
│   │   ├── api.js             # axios client + endpoints
│   │   ├── auth.jsx           # AuthProvider / useAuth
│   │   ├── hooks.js           # useFetch, formatters
│   │   └── styles.css         # design system
│   └── vite.config.js         # /api proxy → Express
├── server/                    # Express API
│   ├── src/
│   │   ├── routes/            # auth, jobs, resumes, analytics
│   │   ├── middleware/        # JWT auth, multer upload
│   │   ├── services/          # mlClient (FastAPI bridge)
│   │   ├── schema.sql         # tables + indexes
│   │   ├── db.js              # SQLite connection + helpers
│   │   ├── seed.js            # demo user, jobs, sample resume
│   │   └── index.js           # app entrypoint
│   └── .env.example
├── ml-service/                # Python ML service
│   ├── main.py                # FastAPI app
│   ├── ml/
│   │   ├── parser.py          # PDF/DOCX/TXT → text + structured fields
│   │   ├── skills.py          # taxonomy, aliases, implications
│   │   ├── matcher.py         # ATS score + job match
│   │   ├── predictor.py       # role classifier inference
│   │   ├── insights.py        # roadmap generation
│   │   ├── train.py           # synthetic data + training
│   │   └── engine.py          # orchestration
│   ├── data/job_profiles.json # role profiles (training source)
│   ├── models/                # trained model + metrics
│   └── requirements.txt
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   └── screenshots/
└── README.md
```

---

## Testing the pipeline

```bash
# ML service — full analysis of a text blob
curl -s -X POST http://localhost:8001/analyze-text \
  -H 'Content-Type: application/json' \
  -d '{"text":"Your resume text … (50+ characters)"}' | jq

# retrain and inspect metrics
cd ml-service && source .venv/bin/activate && python -m ml.train

# API health (API + DB + ML)
curl -s http://localhost:4000/api/analytics/health | jq
```

Verification checklist:

1. Upload a PDF and a DOCX — both should parse (image-only PDFs return a clear 422).
2. Upload a file larger than 5 MB — expect `413`.
3. Create a job with required skills, then re-run matching — the score must change.
4. Register a second user — the new account must not see the demo account's resumes.

---

## Roadmap

- [ ] Swap SQLite for PostgreSQL via `DATABASE_URL` (schema is already compatible)
- [ ] Resume rewriting suggestions powered by an LLM (bullet-level rewrites)
- [ ] PDF report export (pdfkit / jsPDF)
- [ ] Recruiter view: rank all candidates for a job
- [ ] Embedding-based similarity (sentence-transformers) alongside TF-IDF
- [ ] GitHub Actions CI: lint + tests + Playwright smoke test

---

## License

MIT — see [LICENSE](LICENSE).
