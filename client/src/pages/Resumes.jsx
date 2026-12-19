import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { endpoints } from "../api.js";
import { formatDate, scoreTone, useFetch } from "../hooks.js";
import Topbar from "../components/Topbar.jsx";
import { Empty, ErrorBox, Loader } from "../components/States.jsx";
import { IconPlus, IconTrash } from "../components/Icons.jsx";

export default function Resumes() {
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => endpoints.resumes().then((r) => r.data), []);
  const [deleting, setDeleting] = useState(null);

  const remove = async (id, event) => {
    event.stopPropagation();
    if (!window.confirm("Delete this analysis? Matches for it are removed too.")) return;
    setDeleting(id);
    try {
      await endpoints.deleteResume(id);
      await refetch();
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleting(null);
    }
  };

  const resumes = data?.resumes || [];

  return (
    <>
      <Topbar title="My resumes" subtitle="Every analysis is stored with its full ML payload">
        <Link className="btn btn-primary btn-sm" to="/analyze">
          <IconPlus width={14} height={14} /> New analysis
        </Link>
      </Topbar>

      <div className="content">
        <ErrorBox message={error} />
        {loading ? <Loader text="Loading resumes…" /> : null}

        {!loading && resumes.length === 0 && (
          <div className="card">
            <Empty
              title="No resumes analyzed yet"
              hint="Upload a PDF or paste your resume text to get an ATS score, role prediction and job matches."
              action={<Link className="btn btn-primary btn-sm" to="/analyze">Analyze a resume</Link>}
            />
          </div>
        )}

        {resumes.length > 0 && (
          <div className="card">
            <table className="table">
              <thead>
                <tr>
                  <th>Candidate / file</th>
                  <th>Predicted role</th>
                  <th>ATS score</th>
                  <th>Skills</th>
                  <th>Best match</th>
                  <th>Analyzed</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {resumes.map((resume) => (
                  <tr key={resume.id} onClick={() => navigate(`/resumes/${resume.id}`)}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{resume.candidate_name || "Unknown candidate"}</div>
                      <div className="tiny muted">{resume.filename}</div>
                    </td>
                    <td>
                      <span className="chip">{resume.predicted_role || "—"}</span>
                    </td>
                    <td>
                      <span className={`badge badge-${scoreTone(resume.quality_score)}`}>
                        {Math.round(resume.quality_score ?? 0)}/100
                      </span>
                    </td>
                    <td className="small muted">{resume.skill_count}</td>
                    <td className="small">
                      {resume.best_match_score != null ? (
                        <span className="pill-score" style={{ color: "#a5b4fc" }}>
                          {Math.round(resume.best_match_score)}%
                        </span>
                      ) : "—"}
                      <span className="tiny muted"> ({resume.match_count})</span>
                    </td>
                    <td className="tiny muted">{formatDate(resume.created_at)}</td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={(event) => remove(resume.id, event)}
                        disabled={deleting === resume.id}
                        title="Delete analysis"
                      >
                        <IconTrash width={14} height={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
