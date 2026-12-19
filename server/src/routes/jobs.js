import { Router } from "express";
import { z } from "zod";
import { q } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

const jobSchema = z.object({
  title: z.string().min(2),
  company: z.string().min(2),
  location: z.string().optional(),
  description: z.string().min(20, "Description should be at least 20 characters"),
  required_skills: z.array(z.string()).optional().default([]),
});

const toJob = (row) => row && {
  ...row,
  required_skills: JSON.parse(row.required_skills || "[]"),
};

router.get("/", requireAuth, (req, res) => {
  const search = (req.query.search || "").toString().trim();
  const rows = search
    ? q.all(
        `SELECT * FROM jobs
         WHERE title LIKE ? OR company LIKE ? OR required_skills LIKE ?
         ORDER BY created_at DESC`,
        [`%${search}%`, `%${search}%`, `%${search}%`]
      )
    : q.all("SELECT * FROM jobs ORDER BY created_at DESC");
  res.json({ jobs: rows.map(toJob) });
});

router.get("/:id", requireAuth, (req, res) => {
  const row = q.get("SELECT * FROM jobs WHERE id = ?", [req.params.id]);
  if (!row) return res.status(404).json({ error: "Job not found." });
  res.json({ job: toJob(row) });
});

router.post("/", requireAuth, (req, res) => {
  const parsed = jobSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });

  const { title, company, location = "Remote", description, required_skills } = parsed.data;
  const result = q.run(
    `INSERT INTO jobs (title, company, location, description, required_skills, created_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [title, company, location, description, JSON.stringify(required_skills), req.user.id]
  );
  const row = q.get("SELECT * FROM jobs WHERE id = ?", [result.lastInsertRowid]);
  res.status(201).json({ job: toJob(row) });
});

router.delete("/:id", requireAuth, (req, res) => {
  const result = q.run("DELETE FROM jobs WHERE id = ?", [req.params.id]);
  if (result.changes === 0) return res.status(404).json({ error: "Job not found." });
  res.json({ deleted: Number(req.params.id) });
});

export default router;
