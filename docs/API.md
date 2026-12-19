# API Reference

Two HTTP services:

- **Express API** — `http://localhost:4000/api` (business logic, auth, SQL)
- **FastAPI ML service** — `http://localhost:8001` (parsing, scoring, matching)
- Interactive ML docs: `http://localhost:8001/docs`

All Express endpoints except `/auth/register` and `/auth/login` require:

```
Authorization: Bearer <jwt>
```

Errors are always `{ "error": "human readable message" }` with a 4xx/5xx status.

---

## Auth

### POST /api/auth/register

```json
{ "name": "Aarav Mehta", "email": "aarav@example.com", "password": "secret123", "role": "candidate" }
```

`201` →

```json
{
  "token": "eyJhbGciOi…",
  "user": { "id": 2, "name": "Aarav Mehta", "email": "aarav@example.com", "role": "candidate" }
}
```

Errors: `409` email already exists · `400` validation.

### POST /api/auth/login

```json
{ "email": "demo@resumeai.dev", "password": "Demo@123" }
```

`200` → same shape as register. `401` on bad credentials.

### GET /api/auth/me

`200` → `{ "user": { … } }`

---

## Jobs

### GET /api/jobs?search=react

`200` →

```json
{
  "jobs": [
    {
      "id": 1,
      "title": "Full Stack Developer + AI",
      "company": "Northwind Technologies",
      "location": "Bengaluru",
      "description": "Build and ship end-to-end web applications …",
      "required_skills": ["HTML", "CSS", "JavaScript", "React", "Node.js", "Python", "SQL", "Machine Learning"],
      "created_at": "2026-12-19 10:48:31"
    }
  ]
}
```

### POST /api/jobs

```json
{
  "title": "Backend Developer",
  "company": "Acme",
  "location": "Remote",
  "description": "Node.js, Express and PostgreSQL …",
  "required_skills": ["Node.js", "Express.js", "SQL"]
}
```

`201` → `{ "job": { … } }`

### DELETE /api/jobs/:id

`200` → `{ "deleted": 1 }` (cascades to its matches)

---

## Resumes

### POST /api/resumes

`multipart/form-data`:

| field | type | required |
| --- | --- | --- |
| `resume` | file (`.pdf`, `.docx`, `.txt`, `.md`, ≤ 5 MB) | yes |

`201` →

```json
{
  "resume": { "id": 3, "filename": "cv.pdf", "quality_score": 85, "predicted_role": "Full Stack Developer" },
  "analysis": {
    "candidate": { "name": "Rahul Sharma", "email": "…", "phone": "…", "github": "…", "linkedin": "…" },
    "stats": { "word_count": 149, "experience_years": 4, "sections": { "summary": true, "projects": true } },
    "skills": ["CSS", "HTML", "JavaScript", "Machine Learning", "Node.js", "Python", "React", "SQL"],
    "skills_detected": ["CSS", "HTML", "JavaScript", "Node.js", "Python", "React"],
    "implied_skills": ["Machine Learning", "SQL"],
    "skills_by_category": { "Frontend": ["CSS", "HTML", "JavaScript", "React"] },
    "skill_count": 23,
    "quality": {
      "score": 85,
      "grade": "Excellent",
      "criteria": [{ "key": "length", "label": "Resume length", "score": 3, "max": 10, "hint": "149 words…" }],
      "action_verbs": ["automated", "built", "deployed"],
      "weak_phrases": [],
      "suggestions": ["149 words. 1 page is ideal for freshers."]
    },
    "role_prediction": {
      "predicted_role": "Full Stack Developer",
      "confidence": 84,
      "distribution": [{ "role": "Full Stack Developer", "confidence": 84 }],
      "core_skills": ["HTML", "CSS", "JavaScript", "React", "Node.js"]
    },
    "roadmap": [{ "skill": "MongoDB", "category": "Database", "action": "Model one collection…" }],
    "match": { "score": 73.1, "verdict": "Strong match — apply, tailor the summary" }
  },
  "matches": [
    {
      "job_id": 1,
      "job_title": "Full Stack Developer + AI",
      "company": "Northwind Technologies",
      "score": 73.1,
      "verdict": "Strong match — apply, tailor the summary",
      "breakdown": { "skill_coverage": 100, "text_similarity": 14.4, "keyword_density": 32 },
      "required_skills": ["…"],
      "matched_skills": ["CSS", "HTML", "JavaScript", "Machine Learning", "Node.js", "Python", "React", "SQL"],
      "missing_skills": [],
      "bonus_skills": ["Docker", "Express.js"],
      "roadmap": []
    }
  ]
}
```

Errors: `400` no file / bad type · `413` too large · `422` unreadable PDF (scanned image).

### POST /api/resumes/analyze-text

```json
{ "text": "Resume text of at least 50 characters…", "job_id": 1 }
```

`201` → same shape as upload (job_id optional; it adds a single `match` block for that job).

### GET /api/resumes

`200` →

```json
{
  "resumes": [
    {
      "id": 1,
      "filename": "aarav-mehta-resume.txt",
      "candidate_name": "Aarav Mehta",
      "predicted_role": "Full Stack Developer",
      "quality_score": 95,
      "skill_count": 26,
      "best_match_score": 73.1,
      "match_count": 4,
      "created_at": "2026-12-19 10:48:34"
    }
  ]
}
```

### GET /api/resumes/:id

`200` → `{ resume, analysis, matches[] }` (full stored report, full resume text excluded).

### POST /api/resumes/:id/match

No body → re-match against every job.
`{ "job_id": 2 }` → re-match one job only.

`200` → `{ "matches": [ … ] }` sorted by score desc.

### DELETE /api/resumes/:id

`200` → `{ "deleted": 1 }` (cascades to matches)

---

## Analytics

### GET /api/analytics/overview

```json
{
  "totals": {
    "resume_count": 2, "avg_quality": 90, "best_quality": 95, "avg_skills": 24.5,
    "max_experience": 4, "match_count": 8, "avg_match_score": 60.1, "best_match_score": 73.1
  },
  "recent": [ { "id": 2, "candidate_name": "Rahul Sharma", "predicted_role": "Full Stack Developer", "quality_score": 85 } ],
  "top_skills": [ { "skill": "React", "count": 2 } ],
  "best_matches": [ { "title": "Full Stack Developer + AI", "company": "Northwind Technologies", "score": 73.1, "resume_id": 2, "job_id": 1 } ],
  "role_distribution": [ { "role": "Full Stack Developer", "count": 2 } ],
  "job_count": 4
}
```

### GET /api/analytics/health

```json
{
  "api": { "up": true },
  "database": { "up": true },
  "ml_service": { "up": true, "status": "ok", "service": "ml-service", "version": "1.0.0" }
}
```

---

## FastAPI ML service

### POST /analyze

`multipart/form-data`: `file` (required), `job` (optional JSON string)

### POST /analyze-text

```json
{ "text": "…", "job": { "id": 1, "title": "…", "description": "…", "required_skills": ["React"] } }
```

### POST /match

```json
{
  "resume_text": "…",
  "job": { "id": 1, "title": "Full Stack", "company": "Acme", "description": "…", "required_skills": ["React", "Node.js"] }
}
```

`200` → `{ score, verdict, breakdown, matched_skills, missing_skills, bonus_skills, roadmap }`

### POST /predict-role

```json
{ "text": "React, Redux, Node.js, SQL, Docker, Python" }
```

→

```json
{
  "predicted_role": "Full Stack Developer",
  "confidence": 73.5,
  "distribution": [{ "role": "Full Stack Developer", "confidence": 73.5 }],
  "core_skills": ["HTML", "CSS", "…"]
}
```

### GET /metrics

Training metrics (`samples`, `classes`, `cv_accuracy_mean`) — regenerated by `POST /train`.

### POST /train

Retrains the role classifier from `data/job_profiles.json` and reloads it in memory.
