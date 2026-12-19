import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";

import { DB_FILE, migrate } from "./db.js";
import authRoutes from "./routes/auth.js";
import jobRoutes from "./routes/jobs.js";
import resumeRoutes from "./routes/resumes.js";
import analyticsRoutes from "./routes/analytics.js";
import { seed } from "./seed.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);

migrate();

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json({ limit: "2mb" }));
app.use(morgan(process.env.NODE_ENV === "test" ? "tiny" : "dev"));

app.get("/api", (_req, res) => {
  res.json({
    name: "AI Resume Analyzer API",
    version: "1.0.0",
    endpoints: [
      "POST /api/auth/register",
      "POST /api/auth/login",
      "GET  /api/auth/me",
      "GET  /api/jobs",
      "POST /api/jobs",
      "POST /api/resumes        (multipart: resume)",
      "POST /api/resumes/analyze-text",
      "GET  /api/resumes",
      "GET  /api/resumes/:id",
      "POST /api/resumes/:id/match",
      "GET  /api/analytics/overview",
      "GET  /api/analytics/health",
    ],
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/analytics", analyticsRoutes);

app.use((req, res) => res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` }));

// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  const status = error.status || (error.message?.includes("Unsupported file type") ? 400 : 500);
  console.error("[error]", error.message);
  res.status(status).json({ error: error.message || "Internal server error" });
});

const server = app.listen(PORT, "0.0.0.0", async () => {
  console.log(`\n  API     →  http://localhost:${PORT}/api`);
  console.log(`  SQLite  →  ${DB_FILE}`);
  const seeded = await seed();
  if (seeded) console.log("  Seed    →  demo data ready");
  console.log("");
});

export { app, server };
