import { Router } from "express";
import { q } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { mlHealth } from "../services/mlClient.js";

const router = Router();

/** GET /api/analytics/overview — dashboard KPIs for the logged-in user */
router.get("/overview", requireAuth, (req, res) => {
  const userId = req.user.id;

  const totals = q.get(
    `SELECT
       COUNT(*)                                   AS resume_count,
       ROUND(AVG(quality_score), 1)                AS avg_quality,
       ROUND(MAX(quality_score), 1)                AS best_quality,
       ROUND(AVG(skill_count), 1)                  AS avg_skills,
       ROUND(MAX(experience_years), 1)              AS max_experience
     FROM resumes WHERE user_id = ?`,
    [userId]
  );

  const matchTotals = q.get(
    `SELECT COUNT(*) AS match_count, ROUND(AVG(m.score), 1) AS avg_match_score,
            ROUND(MAX(m.score), 1) AS best_match_score
     FROM matches m JOIN resumes r ON r.id = m.resume_id
     WHERE r.user_id = ?`,
    [userId]
  );

  const recent = q.all(
    `SELECT id, filename, candidate_name, predicted_role, quality_score, skill_count, created_at
     FROM resumes WHERE user_id = ? ORDER BY id DESC LIMIT 5`,
    [userId]
  );

  // aggregate skills across the user's resumes
  const skillCounter = new Map();
  for (const row of q.all("SELECT analysis_json FROM resumes WHERE user_id = ?", [userId])) {
    try {
      for (const skill of JSON.parse(row.analysis_json).skills || []) {
        skillCounter.set(skill, (skillCounter.get(skill) || 0) + 1);
      }
    } catch { /* ignore malformed row */ }
  }
  const topSkills = [...skillCounter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([skill, count]) => ({ skill, count }));

  // best match per job (a user may have several resumes against the same job)
  const bestMatches = q.all(
    `SELECT m.score, m.verdict, j.title, j.company, m.resume_id, m.job_id
     FROM matches m
     JOIN resumes r ON r.id = m.resume_id
     JOIN jobs j ON j.id = m.job_id
     WHERE r.user_id = ?
       AND m.score = (
         SELECT MAX(m2.score)
         FROM matches m2
         JOIN resumes r2 ON r2.id = m2.resume_id
         WHERE m2.job_id = m.job_id AND r2.user_id = ?
       )
     GROUP BY m.job_id
     ORDER BY m.score DESC
     LIMIT 5`,
    [userId, userId]
  );

  const roleDistribution = q.all(
    `SELECT predicted_role AS role, COUNT(*) AS count
     FROM resumes WHERE user_id = ? AND predicted_role IS NOT NULL
     GROUP BY predicted_role ORDER BY count DESC`,
    [userId]
  );

  res.json({
    totals: { ...totals, ...matchTotals },
    recent,
    top_skills: topSkills,
    best_matches: bestMatches,
    role_distribution: roleDistribution,
    job_count: q.get("SELECT COUNT(*) AS count FROM jobs").count,
  });
});

router.get("/health", async (_req, res) => {
  const ml = await mlHealth();
  let dbOk = true;
  try {
    q.get("SELECT 1 AS ok");
  } catch {
    dbOk = false;
  }
  res.json({
    api: { up: true },
    database: { up: dbOk },
    ml_service: ml,
  });
});

export default router;
