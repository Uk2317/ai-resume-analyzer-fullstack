# Architecture

## Service topology

```
┌──────────────────────────┐
│  Browser (React SPA)     │
│  Vite dev server :5173   │
└────────────┬─────────────┘
             │  /api/*  (same-origin, proxied by Vite)
┌────────────▼─────────────┐
│  Express API :4000       │
│  · JWT auth (bcrypt)     │
│  · Zod validation        │
│  · multer upload (5 MB)  │
│  · SQL via better-sqlite3│
└───────┬──────────┬───────┘
        │          │ HTTP (axios, form-data)
        │          ▼
        │   ┌──────────────────────┐
        │   │  FastAPI ML :8001    │
        │   │  · parse (pypdf/docx)│
        │   │  · skill taxonomy    │
        │   │  · ATS scoring       │
        │   │  · role classifier   │
        │   │  · job matching      │
        │   └──────────────────────┘
        ▼
┌──────────────────────────┐
│  SQLite  server/data/    │
│  users · jobs · resumes  │
│  matches                 │
└──────────────────────────┘
```

## Why three processes?

| Decision | Reason | Trade-off |
| --- | --- | --- |
| React served by Vite in dev | Instant HMR, `/api` proxy removes CORS entirely | Production needs `vite build` + static hosting |
| Separate Python service | ML ecosystem (scikit-learn) is Python; the model can be retrained, versioned and scaled independently | One extra network hop and one more failure mode |
| SQLite | Zero setup, single file, real SQL with FKs and indexes | Single-writer; production would use PostgreSQL |
| JSON columns for analyses | Historical reports stay reproducible even after scoring rules change | No SQL-level querying inside the payload |
| Explainable scoring over an LLM | Deterministic, cheap, defensible in hiring decisions | Less "smart" at nuance than a language model |

## Upload request, step by step

1. **Client** validates extension and size, builds `FormData`, posts to `/api/resumes` with the JWT.
2. **Express** `requireAuth` verifies the JWT and attaches `req.user`.
3. **multer** streams the file into memory (`5 MB` limit, filter on extension + MIME).
4. **services/mlClient** forwards the buffer to FastAPI `POST /analyze` using `form-data`.
5. **FastAPI**:
   - `parser.extract_text` → `pypdf` or `python-docx` or UTF-8 decode
   - `parser.clean_text` + `contact_info` + `detect_sections` + `experience_years`
   - `skills.extract_skills` → regex over the taxonomy with alias + implication resolution
   - `matcher.quality_report` → 8 weighted criteria + suggestions
   - `predictor.predict_role` → TF-IDF + logistic regression probabilities
   - `insights.roadmap` → missing skills to next actions
6. **Express** persists the resume row, then calls `POST /match` once per job and upserts
   into `matches` with `ON CONFLICT (resume_id, job_id) DO UPDATE`.
7. **Response** returns the analysis and ranked matches; React renders the report.

Failure paths are explicit: unsupported type → `400`, oversize → `413`, scanned/unreadable
PDF → `422`, ML service down → readable error mentioning the start command.

## Data model

```sql
users(id, name, email UNIQUE, password_hash, role, created_at)
jobs(id, title, company, location, description, required_skills JSON, created_by, created_at)
resumes(id, user_id, filename, file_type, file_size, raw_text, candidate_name, email, phone,
        predicted_role, role_confidence, quality_score, skill_count, experience_years,
        analysis_json, created_at)
matches(id, resume_id, job_id, score, verdict, result_json, created_at,
        UNIQUE(resume_id, job_id))
```

- `ON DELETE CASCADE` from `resumes` cleans up matches; `jobs` deletion also removes matches.
- Indexes: `resumes(user_id)`, `resumes(created_at)`, `matches(resume_id)`, `matches(job_id)`,
  `matches(score)`.
- Every read is scoped by `user_id` — a user can never fetch another user's resume.

## Scoring internals

### ATS quality (0-100)

| Criterion | Max | Signal |
| --- | --- | --- |
| Resume length | 10 | word count band (350-700 ideal) |
| Contact details | 10 | email, phone, LinkedIn, GitHub |
| Standard sections | 15 | summary, experience, education, skills, projects |
| Technical skills coverage | 20 | recognised skill count |
| Strong action verbs | 12 | built, designed, optimised, … |
| Quantified impact | 13 | numbers with %, users, ms, hours |
| Readability & bullets | 10 | bullet count |
| Keyword hygiene | 10 | filler phrases ("responsible for", …) |

Suggestions are generated from the weakest criteria first, so advice is ordered by impact.

### Job match (0-100)

```
0.60 × skill_coverage
0.25 × min(100, cosine_similarity × 100 × 2.2)
0.15 × keyword_density
```

`skill_coverage` uses canonical skill names (so "reactjs" in a JD matches "React" in a resume).
`keyword_density` measures how many of the job description's top TF-IDF terms appear in the
resume. The similarity multiplier calibrates raw cosine values (typically 0.05-0.45 for
resume/JD pairs) into a 0-100 band; the raw value is still exposed as `text_similarity`.

### Role classifier

- Pipeline: `TfidfVectorizer(ngram_range=(1,2), sublinear_tf=True, min_df=2)` →
  `LogisticRegression(max_iter=2000, C=6)`
- Training set: synthetic, generated from `ml-service/data/job_profiles.json`
  (8 roles × 320 samples, seeded for reproducibility)
- Evaluated with 4-fold cross-validation; metrics written to `ml-service/models/metrics.json`
- Model persisted with joblib; lazily trained on first use if the artifact is missing

## Security notes

- Passwords: bcrypt, cost 10; hashes never leave the server.
- JWT: HS256, 7-day expiry, secret from `JWT_SECRET` (no default in production).
- Uploads: extension + MIME allowlist, 5 MB cap, memory storage (no filesystem writes).
- SQL: every query uses bound parameters — no string concatenation.
- Ownership: all resume/match queries filter on `req.user.id`.

## Known limitations

1. Image-only PDFs need OCR (returns a clear `422` today).
2. Skill detection is lexical; no embeddings or context awareness yet.
3. Role classifier is trained on synthetic profiles — a demo of the pipeline, not a benchmark.
4. Matching is recomputed synchronously; a queue would be needed for bulk recruiter imports.
5. SQLite is single-writer; concurrent uploads serialise.
