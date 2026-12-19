import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { endpoints } from "../api.js";
import { formatDate, useFetch } from "../hooks.js";
import Topbar from "../components/Topbar.jsx";
import AnalysisReport from "../components/AnalysisReport.jsx";
import { ErrorBox, Loader } from "../components/States.jsx";
import { IconRefresh } from "../components/Icons.jsx";

export default function ResumeDetail() {
  const { id } = useParams();
  const { data, loading, error, refetch } = useFetch(() => endpoints.resume(id).then((r) => r.data), [id]);
  const [rematching, setRematching] = useState(false);
  const [notice, setNotice] = useState("");

  const rematch = async () => {
    setRematching(true);
    setNotice("");
    try {
      const response = await endpoints.rematch(id);
      setNotice(`Re-matched against ${response.data.matches.length} job(s).`);
      await refetch();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setRematching(false);
    }
  };

  const resume = data?.resume;

  return (
    <>
      <Topbar
        title={resume?.candidate_name || "Resume report"}
        subtitle={resume ? `${resume.filename} · analyzed ${formatDate(resume.created_at)}` : "Loading report…"}
      >
        <Link className="btn btn-sm btn-ghost" to="/resumes">Back</Link>
        <button className="btn btn-sm" onClick={rematch} disabled={rematching || !resume}>
          {rematching ? <span className="spinner" /> : <IconRefresh width={14} height={14} />}
          Re-run matching
        </button>
      </Topbar>

      <div className="content">
        <ErrorBox message={error} />
        {notice ? <div className="demo-hint" style={{ marginBottom: 14 }}>{notice}</div> : null}
        {loading ? <Loader text="Loading report…" /> : null}
        {data?.analysis ? <AnalysisReport analysis={data.analysis} matches={data.matches || []} /> : null}
      </div>
    </>
  );
}
