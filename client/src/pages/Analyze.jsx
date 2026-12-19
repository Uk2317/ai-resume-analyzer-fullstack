import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../api.js";
import Topbar from "../components/Topbar.jsx";
import AnalysisReport from "../components/AnalysisReport.jsx";
import { ErrorBox } from "../components/States.jsx";
import { IconFile, IconUpload } from "../components/Icons.jsx";

const ACCEPT = ".pdf,.docx,.txt,.md";

export default function Analyze() {
  const [tab, setTab] = useState("upload");
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  const pickFile = (selected) => {
    if (!selected) return;
    const ok = ACCEPT.split(",").some((ext) => selected.name.toLowerCase().endsWith(ext));
    if (!ok) {
      setError(`Unsupported file type. Please upload ${ACCEPT}.`);
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError("File is larger than 5 MB.");
      return;
    }
    setError("");
    setFile(selected);
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    pickFile(event.dataTransfer.files?.[0]);
  };

  const analyze = async () => {
    setError("");
    setResult(null);

    if (tab === "upload" && !file) return setError("Choose a resume file first.");
    if (tab === "text" && text.trim().length < 50) return setError("Paste at least 50 characters of resume text.");

    setBusy(true);
    setProgress(0);
    setStage("Uploading…");

    try {
      let response;
      if (tab === "upload") {
        const formData = new FormData();
        formData.append("resume", file);
        response = await endpoints.uploadResume(formData, setProgress);
      } else {
        setStage("Analyzing text…");
        response = await endpoints.analyzeText({ text });
      }
      setStage("Scoring & matching…");
      setResult(response.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setStage("");
    }
  };

  return (
    <>
      <Topbar
        title="Analyze a resume"
        subtitle="PDF, DOCX or plain text — parsed, scored and matched in one request"
      >
        <Link className="btn btn-sm btn-ghost" to="/resumes">History</Link>
      </Topbar>

      <div className="content">
        <div className="stack" style={{ gap: 16 }}>
          <div className="card">
            <div className="row-between" style={{ marginBottom: 16 }}>
              <div className="tabs">
                <button className={`tab${tab === "upload" ? " active" : ""}`} onClick={() => setTab("upload")}>
                  Upload file
                </button>
                <button className={`tab${tab === "text" ? " active" : ""}`} onClick={() => setTab("text")}>
                  Paste text
                </button>
              </div>
              <span className="tiny muted">Max 5 MB · .pdf .docx .txt .md</span>
            </div>

            <ErrorBox message={error} />

            {tab === "upload" ? (
              <>
                <div
                  className={`dropzone${dragging ? " dragging" : ""}`}
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                >
                  <div className="dropzone-icon">
                    <IconUpload width={22} height={22} color="#fff" />
                  </div>
                  {file ? (
                    <>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{file.name}</div>
                      <div className="tiny muted" style={{ marginTop: 4 }}>
                        {(file.size / 1024).toFixed(0)} KB · click to choose another file
                      </div>
                    </>
                  ) : (
                    <>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>Drop your resume here</div>
                      <div className="tiny muted" style={{ marginTop: 4 }}>
                        or click to browse — text-based PDF, DOCX, TXT
                      </div>
                    </>
                  )}
                  <input
                    ref={inputRef}
                    type="file"
                    accept={ACCEPT}
                    hidden
                    onChange={(event) => pickFile(event.target.files?.[0])}
                  />
                </div>
              </>
            ) : (
              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="resume-text">Resume text</label>
                <textarea
                  id="resume-text"
                  className="textarea"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Paste your resume content here…"
                />
              </div>
            )}

            <div className="row-between" style={{ marginTop: 16 }}>
              <span className="tiny muted">
                Your resume is matched against every job description already in the database.
              </span>
              <button className="btn btn-primary" onClick={analyze} disabled={busy}>
                {busy ? <span className="spinner" /> : <IconFile width={15} height={15} />}
                {busy ? stage || "Analyzing…" : "Analyze resume"}
              </button>
            </div>

            {busy && progress > 0 && progress < 100 && (
              <div className="progress-line" style={{ marginTop: 12 }}>
                <div style={{ width: `${progress}%`, animation: "none" }} />
              </div>
            )}
          </div>

          {result?.analysis ? (
            <>
              <div className="row-between">
                <div className="row" style={{ gap: 8 }}>
                  <span className="badge badge-green">Saved</span>
                  <span className="tiny muted">
                    Resume #{result.resume?.id} stored in SQLite · {result.matches?.length || 0} matches computed
                  </span>
                </div>
                <Link className="btn btn-sm" to={`/resumes/${result.resume?.id}`}>Open permanent report</Link>
              </div>
              <AnalysisReport analysis={result.analysis} matches={result.matches || []} />
            </>
          ) : null}
        </div>
      </div>
    </>
  );
}
