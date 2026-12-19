import React from "react";
import { endpoints } from "../api.js";
import { useFetch } from "../hooks.js";
import Topbar from "../components/Topbar.jsx";

const PIPELINE = [
  {
    step: "1",
    title: "Upload",
    detail: "React sends multipart form data to Express (multer, 5 MB limit, type + size validation).",
  },
  {
    step: "2",
    title: "Parse",
    detail: "FastAPI extracts text with pypdf / python-docx, then pulls contact details, sections and date ranges.",
  },
  {
    step: "3",
    title: "Understand",
    detail: "Skill taxonomy + alias normalisation detects technologies; implications add PostgreSQL ⇒ SQL, scikit-learn ⇒ Machine Learning.",
  },
  {
    step: "4",
    title: "Score",
    detail: "Eight weighted ATS criteria produce an explainable 0-100 quality score with per-criterion hints.",
  },
  {
    step: "5",
    title: "Predict",
    detail: "TF-IDF + Logistic Regression classifier returns the most likely role with a probability distribution.",
  },
  {
    step: "6",
    title: "Match",
    detail: "Skill coverage, TF-IDF cosine similarity and keyword density are combined into a job fit score plus missing-skill roadmap.",
  },
  {
    step: "7",
    title: "Persist",
    detail: "Node writes the resume, analysis JSON and every match to SQLite; the dashboard aggregates them with SQL.",
  },
];

const STACK = [
  ["Frontend", "React 18, Vite, React Router, Recharts, custom CSS design system"],
  ["Backend", "Node.js, Express, JWT auth (bcrypt), Zod validation, multer uploads"],
  ["ML service", "Python, FastAPI, scikit-learn, pandas, pypdf, python-docx"],
  ["Database", "SQLite (better-sqlite3) — schema is PostgreSQL ready"],
  ["DevOps", "npm --prefix scripts per service, .env configuration, three independently runnable processes"],
];

const WEIGHTS = [
  ["Skill coverage", "60%", "Share of the job's required skills present in the resume"],
  ["Text similarity", "25%", "TF-IDF cosine similarity, scaled into a 0-100 band"],
  ["Keyword density", "15%", "Top TF-IDF terms of the JD that also appear in the resume"],
];

export default function HowItWorks() {
  const { data } = useFetch(() => endpoints.health().then((r) => r.data), []);

  const status = [
    ["API", data?.api?.up],
    ["Database", data?.database?.up],
    ["ML service", data?.ml_service?.up],
  ];

  return (
    <>
      <Topbar title="How it works" subtitle="Request lifecycle, scoring model and service health" />
      <div className="content">
        <div className="stack" style={{ gap: 16 }}>
          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Request lifecycle</div>
                <div className="card-sub">Three services, one request</div>
              </div>
            </div>

            <div className="grid grid-3">
              {PIPELINE.map((item) => (
                <div key={item.step} className="card" style={{ background: "rgba(255,255,255,.02)" }}>
                  <div className="row" style={{ gap: 9, marginBottom: 8 }}>
                    <span
                      className="badge badge-brand"
                      style={{ width: 24, height: 24, justifyContent: "center", padding: 0 }}
                    >
                      {item.step}
                    </span>
                    <span style={{ fontWeight: 650, fontSize: 13 }}>{item.title}</span>
                  </div>
                  <p className="tiny muted" style={{ lineHeight: 1.6 }}>{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Match score weights</div>
                  <div className="card-sub">Tunable in ml/matcher.py</div>
                </div>
              </div>
              <table className="table">
                <thead>
                  <tr><th>Signal</th><th>Weight</th><th>What it measures</th></tr>
                </thead>
                <tbody>
                  {WEIGHTS.map(([name, weight, detail]) => (
                    <tr key={name} style={{ cursor: "default" }}>
                      <td style={{ fontWeight: 600 }}>{name}</td>
                      <td><span className="badge badge-brand">{weight}</span></td>
                      <td className="tiny muted">{detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="divider" />
              <p className="tiny muted" style={{ lineHeight: 1.7 }}>
                The role classifier is trained on synthetic data generated from the curated
                role profiles in <span className="mono">ml-service/data/job_profiles.json</span>:
                each profile samples 45-100% of its core skills plus cross-role noise, which keeps
                the model honest about overlap between roles. Swap in real labeled resumes and the
                same pipeline retrains with <span className="mono">python -m ml.train</span>.
              </p>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Service health</div>
                  <div className="card-sub">Live probe of the running stack</div>
                </div>
              </div>

              <div className="stack" style={{ gap: 10 }}>
                {status.map(([label, up]) => (
                  <div className="row-between" key={label}>
                    <span className="small">{label}</span>
                    <span className={`badge ${up ? "badge-green" : "badge-red"}`}>
                      {up === undefined ? "checking…" : up ? "online" : "offline"}
                    </span>
                  </div>
                ))}
                {data?.ml_service?.url && (
                  <div className="tiny muted mono" style={{ marginTop: 4 }}>{data.ml_service.url}</div>
                )}
              </div>

              <div className="divider" />
              <div className="card-title" style={{ marginBottom: 10 }}>Stack</div>
              <div className="stack" style={{ gap: 9 }}>
                {STACK.map(([layer, detail]) => (
                  <div key={layer}>
                    <div className="tiny" style={{ fontWeight: 650, color: "#c7d2fe" }}>{layer}</div>
                    <div className="tiny muted" style={{ lineHeight: 1.55 }}>{detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <div className="card-title">API surface</div>
                <div className="card-sub">Express on :4000 · FastAPI on :8001 · Vite on :5173</div>
              </div>
            </div>
            <div className="grid grid-2">
              <div className="stack" style={{ gap: 6 }}>
                {[
                  ["POST", "/api/auth/register"],
                  ["POST", "/api/auth/login"],
                  ["GET", "/api/auth/me"],
                  ["POST", "/api/resumes"],
                  ["POST", "/api/resumes/analyze-text"],
                  ["GET", "/api/resumes/:id"],
                ].map(([method, path]) => (
                  <div className="row" key={path} style={{ gap: 10 }}>
                    <span className="badge" style={{ minWidth: 52, justifyContent: "center" }}>{method}</span>
                    <span className="mono muted">{path}</span>
                  </div>
                ))}
              </div>
              <div className="stack" style={{ gap: 6 }}>
                {[
                  ["POST", "/api/resumes/:id/match"],
                  ["GET", "/api/jobs · POST /api/jobs"],
                  ["GET", "/api/analytics/overview"],
                  ["POST", "/analyze (FastAPI)"],
                  ["POST", "/match (FastAPI)"],
                  ["POST", "/predict-role (FastAPI)"],
                ].map(([method, path]) => (
                  <div className="row" key={path} style={{ gap: 10 }}>
                    <span className="badge" style={{ minWidth: 52, justifyContent: "center" }}>{method}</span>
                    <span className="mono muted">{path}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
