import React, { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth.jsx";
import { ErrorBox } from "../components/States.jsx";

const DEMO = { email: "demo@resumeai.dev", password: "Demo@123" };

export default function Login() {
  const { login, register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated) return <Navigate to={location.state?.from || "/"} replace />;

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") await login(form.email, form.password);
      else await register({ name: form.name, email: form.email, password: form.password });
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = () => {
    setMode("login");
    setForm({ name: "", ...DEMO });
    setError("");
  };

  return (
    <div className="auth-shell">
      <section className="auth-hero">
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-mark">R</div>
          <div>
            <div className="brand-name" style={{ fontSize: 16 }}>ResumeIQ</div>
            <div className="brand-tag">Full Stack + AI</div>
          </div>
        </div>

        <h1>
          Score your resume.<br />
          Match the job.<br />
          <span style={{ background: "linear-gradient(120deg,#a5b4fc,#22d3ee)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
            Close the gaps.
          </span>
        </h1>

        <p>
          Upload a PDF or DOCX resume and get an explainable ATS score, detected skills,
          an ML-predicted role and a ranked match against every job description — in seconds.
        </p>

        <div className="hero-points">
          {[
            "Explained scoring — every point is traceable, no black box.",
            "TF-IDF + skill taxonomy matching against real job descriptions.",
            "Logistic Regression role prediction from your skill profile.",
            "Learning roadmap generated from the skills you are missing.",
          ].map((point) => (
            <div className="hero-point" key={point}>
              <span className="hero-dot">✓</span>
              <span>{point}</span>
            </div>
          ))}
        </div>

        <div className="chip-row">
          {["React", "Node.js", "Express", "Python", "scikit-learn", "SQLite", "FastAPI"].map((tech) => (
            <span className="chip chip-muted" key={tech}>{tech}</span>
          ))}
        </div>
      </section>

      <section className="auth-card">
        <h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <div className="sub">
          {mode === "login"
            ? "Sign in to analyze resumes and view match scores."
            : "Free account, no credit card. Your resumes stay in your own SQLite DB."}
        </div>

        <ErrorBox message={error} />

        <form onSubmit={submit}>
          {mode === "register" && (
            <div className="field">
              <label htmlFor="name">Full name</label>
              <input
                id="name"
                className="input"
                value={form.name}
                onChange={update("name")}
                placeholder="Aarav Mehta"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className="input"
              value={form.email}
              onChange={update("email")}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={form.password}
              onChange={update("password")}
              placeholder="At least 6 characters"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={6}
              required
            />
          </div>

          <button className="btn btn-primary" style={{ width: "100%", padding: "12px" }} disabled={busy}>
            {busy ? <span className="spinner" /> : null}
            {mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="row-between" style={{ marginTop: 16 }}>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Need an account? Sign up" : "Have an account? Sign in"}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={fillDemo}>Use demo login</button>
        </div>

        <div className="demo-hint">
          <strong>Demo account</strong> — {DEMO.email} / {DEMO.password}
          <br />
          Seeded with 4 job descriptions and one analyzed sample resume.
        </div>
      </section>
    </div>
  );
}
