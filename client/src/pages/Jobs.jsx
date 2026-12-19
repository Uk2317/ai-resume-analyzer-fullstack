import React, { useState } from "react";
import { endpoints } from "../api.js";
import { formatDate, useFetch } from "../hooks.js";
import Topbar from "../components/Topbar.jsx";
import { ErrorBox, Empty, Loader } from "../components/States.jsx";
import { IconPlus, IconTrash } from "../components/Icons.jsx";

const EMPTY_FORM = { title: "", company: "", location: "", description: "", skills: "" };

export default function Jobs() {
  const { data, loading, error, refetch } = useFetch(() => endpoints.jobs().then((r) => r.data), []);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      await endpoints.createJob({
        title: form.title,
        company: form.company,
        location: form.location || "Remote",
        description: form.description,
        required_skills: form.skills
          .split(",")
          .map((skill) => skill.trim())
          .filter(Boolean),
      });
      setForm(EMPTY_FORM);
      setShowForm(false);
      await refetch();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this job description and all its matches?")) return;
    try {
      await endpoints.deleteJob(id);
      await refetch();
    } catch (err) {
      alert(err.message);
    }
  };

  const jobs = (data?.jobs || []).filter((job) => {
    if (!search.trim()) return true;
    const haystack = `${job.title} ${job.company} ${job.required_skills.join(" ")}`.toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  return (
    <>
      <Topbar title="Job descriptions" subtitle="Every resume is matched against these automatically">
        <input
          className="input"
          style={{ width: 210 }}
          placeholder="Search title, company, skill"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm((value) => !value)}>
          <IconPlus width={14} height={14} /> Add job
        </button>
      </Topbar>

      <div className="content">
        <ErrorBox message={error} />

        {showForm && (
          <form className="card" onSubmit={submit} style={{ marginBottom: 16 }}>
            <div className="card-head">
              <div>
                <div className="card-title">New job description</div>
                <div className="card-sub">Skills drive the weighted coverage score — comma separated</div>
              </div>
            </div>

            <ErrorBox message={formError} />

            <div className="grid grid-3">
              <div className="field">
                <label>Job title</label>
                <input className="input" value={form.title} onChange={update("title")} placeholder="Full Stack Developer" required />
              </div>
              <div className="field">
                <label>Company</label>
                <input className="input" value={form.company} onChange={update("company")} placeholder="Acme Corp" required />
              </div>
              <div className="field">
                <label>Location</label>
                <input className="input" value={form.location} onChange={update("location")} placeholder="Bengaluru / Remote" />
              </div>
            </div>

            <div className="field">
              <label>Required skills (comma separated)</label>
              <input
                className="input"
                value={form.skills}
                onChange={update("skills")}
                placeholder="React, Node.js, Python, SQL, Machine Learning"
              />
            </div>

            <div className="field">
              <label>Job description</label>
              <textarea
                className="textarea"
                style={{ minHeight: 120 }}
                value={form.description}
                onChange={update("description")}
                placeholder="Paste the full job description (at least 20 characters)…"
                required
              />
            </div>

            <div className="row-between">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowForm(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={busy}>
                {busy ? <span className="spinner" /> : <IconPlus width={14} height={14} />} Save job
              </button>
            </div>
          </form>
        )}

        {loading ? <Loader text="Loading jobs…" /> : null}

        {!loading && jobs.length === 0 && (
          <div className="card">
            <Empty
              title="No job descriptions"
              hint="Add one to start scoring resume ⇄ job fit. The demo seed ships with four roles."
            />
          </div>
        )}

        {jobs.length > 0 && (
          <div className="grid grid-2">
            {jobs.map((job) => (
              <div className="card" key={job.id}>
                <div className="row-between" style={{ alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontWeight: 650, fontSize: 14 }}>{job.title}</div>
                    <div className="tiny muted" style={{ marginTop: 3 }}>
                      {job.company} · {job.location} · added {formatDate(job.created_at)}
                    </div>
                  </div>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(job.id)} title="Delete job">
                    <IconTrash width={14} height={14} />
                  </button>
                </div>

                <div className="chip-row" style={{ margin: "12px 0" }}>
                  {job.required_skills.length === 0 ? (
                    <span className="tiny muted">No explicit skills — extracted from the description</span>
                  ) : (
                    job.required_skills.map((skill) => (
                      <span className="chip" key={skill}>{skill}</span>
                    ))
                  )}
                </div>

                <p className="tiny muted" style={{ lineHeight: 1.6 }}>
                  {job.description.length > 240 ? `${job.description.slice(0, 240)}…` : job.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
