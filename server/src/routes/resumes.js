import { Router } from "express";
import { z } from "zod";
import { q } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { analyzeResume, analyzeText, matchResume } from "../services/mlClient.js";

const router = Router();
router.use(requireAuth);

const toJob = (row) => ({
  ...row,
  required_skills: JSON.parse(row.required_skills || "[]"),
});

const insertMatch = (resumeId, match) => {
  q.run(
    `INSERT INTO matches (resume_id, job_id, score, verdict, result_json)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(resume_id, job_id) DO UPDATE SET
       score = excluded.score,
       verdict = excluded.verdict,
       result_json = excluded.result_json,
       created_at = datetime('now')`,
    [resumeId, match.job_id, match.score, match.verdict, JSON.stringify(match)]
  );
};

/** Match one resume against every job in the database. */
async function matchAllJobs(resumeId, resumeText) {
  const jobs = q.all("SELECT * FROM jobs ORDER BY created_at DESC").map(toJob);
  const results = [];

  for (const job of jobs) {
    try {
      const match = await matchResume({ resumeText, job });
      insertMatch(resumeId, match);
      results.push(match);
    } catch (error) {
      console.error(`[match] job ${job.id} failed:`, error.message);
    }
  }
  return results.sort((a, b) => b.score - a.score);
}

function persistResume(userId, fileMeta, analysis) {
  const result = q.run(
    `INSERT INTO resumes
       (user_id, filename, file_type, file_size, raw_text, candidate_name, email, phone,
        predicted_role, role_confidence, quality_score, skill_count, experience_years, analysis_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      fileMeta.filename,
      fileMeta.file_type,
      fileMeta.file_size,
      analysis.text || analysis.text_preview || "",
      analysis.candidate?.name ?? null,
      analysis.candidate?.email ?? null,
      analysis.candidate?.phone ?? null,
      analysis.role_prediction?.predicted_role ?? null,
      analysis.role_prediction?.confidence ?? null,
      analysis.quality?.score ?? null,
      analysis.skill_count ?? 0,
      analysis.stats?.experience_years ?? 0,
      JSON.stringify(analysis),
    ]
  );
  return Number(result.lastInsertRowid);
}

/** POST /api/resumes — upload + analyse + auto-match against all jobs */
router.post("/", upload.single("resume"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded (field name must be `resume`)." });

    const analysis = await analyzeResume({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mimetype: req.file.mimetype,
    });

    const resumeId = persistResume(req.user.id, {
      filename: req.file.originalname,
      file_type: req.file.mimetype,
      file_size: req.file.size,
    }, analysis);

    const matches = await matchAllJobs(resumeId, analysis.text || analysis.text_preview || "");

    const resume = q.get("SELECT * FROM resumes WHERE id = ?", [resumeId]);
    delete analysis.text; // full text stays server-side
    res.status(201).json({
      resume: { ...resume, analysis_json: undefined, raw_text: undefined },
      analysis,
      matches,
      best_match: matches[0] || null,
    });
  } catch (error) {
    next(error);
  }
});

/** POST /api/resumes/analyze-text — paste a resume instead of uploading */
router.post("/analyze-text", async (req, res, next) => {
  try {
    const schema = z.object({ text: z.string().min(50), job_id: z.number().int().optional() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Provide at least 50 characters of resume text." });

    const job = parsed.data.job_id
      ? toJob(q.get("SELECT * FROM jobs WHERE id = ?", [parsed.data.job_id]))
      : null;
    if (parsed.data.job_id && !job) return res.status(404).json({ error: "Job not found." });

    const analysis = await analyzeText({ text: parsed.data.text, job });
    const resumeId = persistResume(req.user.id, {
      filename: "pasted-resume.txt",
      file_type: "text/plain",
      file_size: parsed.data.text.length,
    }, analysis);

    const matches = await matchAllJobs(resumeId, parsed.data.text);
    delete analysis.text;
    const resume = q.get("SELECT * FROM resumes WHERE id = ?", [resumeId]);
    res.status(201).json({
      resume: { ...resume, analysis_json: undefined, raw_text: undefined },
      analysis,
      matches,
    });
  } catch (error) {
    next(error);
  }
});

/** GET /api/resumes — history for the logged-in user */
router.get("/", (req, res) => {
  const rows = q.all(
    `SELECT r.*, (
        SELECT MAX(m.score) FROM matches m WHERE m.resume_id = r.id
     ) AS best_match_score,
     (SELECT COUNT(*) FROM matches m WHERE m.resume_id = r.id) AS match_count
     FROM resumes r
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC, r.id DESC`,
    [req.user.id]
  );
  res.json({ resumes: rows.map(({ analysis_json, raw_text, ...rest }) => rest) });
});

/** GET /api/resumes/:id — full analysis + stored matches */
router.get("/:id", (req, res) => {
  const row = q.get("SELECT * FROM resumes WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
  if (!row) return res.status(404).json({ error: "Resume not found." });

  const matches = q
    .all("SELECT * FROM matches WHERE resume_id = ? ORDER BY score DESC", [row.id])
    .map((m) => ({ ...JSON.parse(m.result_json), created_at: m.created_at }));

  const analysis = JSON.parse(row.analysis_json);
  delete analysis.text;

  res.json({
    resume: { ...row, analysis_json: undefined, raw_text: undefined },
    analysis,
    matches,
  });
});

/** POST /api/resumes/:id/match — (re)run matching, optionally for one job */
router.post("/:id/match", async (req, res, next) => {
  try {
    const row = q.get("SELECT * FROM resumes WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
    if (!row) return res.status(404).json({ error: "Resume not found." });

    const analysis = JSON.parse(row.analysis_json);
    const resumeText = analysis.text || analysis.text_preview || row.raw_text;

    if (req.body?.job_id) {
      const job = toJob(q.get("SELECT * FROM jobs WHERE id = ?", [req.body.job_id]));
      if (!job) return res.status(404).json({ error: "Job not found." });
      const match = await matchResume({ resumeText, job });
      insertMatch(row.id, match);
      return res.json({ matches: [match] });
    }

    const matches = await matchAllJobs(row.id, resumeText);
    res.json({ matches });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", (req, res) => {
  const result = q.run("DELETE FROM resumes WHERE id = ? AND user_id = ?", [req.params.id, req.user.id]);
  if (result.changes === 0) return res.status(404).json({ error: "Resume not found." });
  res.json({ deleted: Number(req.params.id) });
});

export default router;
