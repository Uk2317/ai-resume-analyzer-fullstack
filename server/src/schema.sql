-- Schema for the AI Resume Analyzer (SQLite dialect, portable to PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  email         TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'candidate' CHECK (role IN ('candidate', 'recruiter')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS jobs (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  title           TEXT NOT NULL,
  company         TEXT NOT NULL,
  location        TEXT DEFAULT 'Remote',
  description     TEXT NOT NULL,
  required_skills TEXT NOT NULL DEFAULT '[]',   -- JSON array of canonical skills
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS resumes (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  filename         TEXT NOT NULL,
  file_type        TEXT,
  file_size        INTEGER,
  raw_text         TEXT NOT NULL,
  candidate_name   TEXT,
  email            TEXT,
  phone            TEXT,
  predicted_role   TEXT,
  role_confidence  REAL,
  quality_score    REAL,
  skill_count      INTEGER,
  experience_years REAL,
  analysis_json    TEXT NOT NULL,              -- full ML payload
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS matches (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  resume_id   INTEGER NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
  job_id      INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  score       REAL NOT NULL,
  verdict     TEXT,
  result_json TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (resume_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_resumes_user     ON resumes(user_id);
CREATE INDEX IF NOT EXISTS idx_resumes_created  ON resumes(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_matches_resume   ON matches(resume_id);
CREATE INDEX IF NOT EXISTS idx_matches_job      ON matches(job_id);
CREATE INDEX IF NOT EXISTS idx_matches_score    ON matches(score DESC);
