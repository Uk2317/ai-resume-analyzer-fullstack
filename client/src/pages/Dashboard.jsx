import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bar, BarChart, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { endpoints } from "../api.js";
import { formatDate, scoreTone, useFetch } from "../hooks.js";
import { ErrorBox, Loader, Empty } from "../components/States.jsx";
import Topbar from "../components/Topbar.jsx";
import ScoreRing from "../components/ScoreRing.jsx";
import { IconPlus, IconSpark, IconTarget } from "../components/Icons.jsx";

const PIE_COLORS = ["#6366f1", "#22d3ee", "#34d399", "#fbbf24", "#f472b6", "#a78bfa"];

function MetricCard({ label, value, suffix, foot, tone }) {
  return (
    <div className="card metric">
      <span className="metric-label">{label}</span>
      <span className="metric-value" style={tone ? { color: tone } : undefined}>
        {value ?? "—"}
        {suffix ? <small>{suffix}</small> : null}
      </span>
      {foot ? <span className="metric-foot">{foot}</span> : null}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch(() => endpoints.overview().then((r) => r.data), []);

  const totals = data?.totals || {};
  const bestMatch = data?.best_matches?.[0];

  return (
    <>
      <Topbar
        title="Dashboard"
        subtitle="Your resume performance and best job matches at a glance"
      >
        <button className="btn btn-ghost btn-sm" onClick={refetch}>Refresh</button>
        <Link className="btn btn-primary" to="/analyze">
          <IconPlus width={15} height={15} /> Analyze resume
        </Link>
      </Topbar>

      <div className="content">
        <ErrorBox message={error} />
        {loading ? <Loader text="Loading dashboard…" /> : null}

        {!loading && data && (
          <div className="stack" style={{ gap: 16 }}>
            <div className="grid grid-4">
              <MetricCard
                label="Resumes analyzed"
                value={totals.resume_count ?? 0}
                foot={`${data.job_count} job descriptions loaded`}
              />
              <MetricCard
                label="Average ATS score"
                value={totals.avg_quality ?? "—"}
                suffix="/100"
                tone={totals.avg_quality ? undefined : "var(--muted)"}
                foot={totals.best_quality ? `Best: ${totals.best_quality}/100` : "Upload a resume to begin"}
              />
              <MetricCard
                label="Best job match"
                value={totals.best_match_score ?? "—"}
                suffix="%"
                tone="#a5b4fc"
                foot={bestMatch ? `${bestMatch.title}` : "Analyze against a job"}
              />
              <MetricCard
                label="Avg skills detected"
                value={totals.avg_skills ?? "—"}
                foot={`${totals.match_count ?? 0} resume ⇄ job comparisons`}
              />
            </div>

            <div className="grid grid-2-1">
              <div className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Top skills across your resumes</div>
                    <div className="card-sub">Frequency of each detected skill</div>
                  </div>
                  <span className="badge badge-brand">{data.top_skills.length} skills</span>
                </div>

                {data.top_skills.length === 0 ? (
                  <Empty
                    title="No skills detected yet"
                    hint="Upload a resume and the taxonomy will highlight every technology it finds."
                   />
                ) : (
                  <div style={{ height: 290 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.top_skills} layout="vertical" margin={{ left: 8, right: 18, top: 4, bottom: 4 }}>
                        <XAxis type="number" hide allowDecimals={false} domain={[0, Math.max(1, ...data.top_skills.map((s) => s.count)) * 1.15]} />
                        <YAxis
                          type="category"
                          dataKey="skill"
                          width={128}
                          tick={{ fill: "#93a0c8", fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "#121933",
                            border: "1px solid rgba(120,137,190,.28)",
                            borderRadius: 10,
                            fontSize: 12,
                          }}
                          cursor={{ fill: "rgba(99,102,241,.08)" }}
                        />
                        <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={13}>
                          {data.top_skills.map((_, index) => (
                            <Cell key={index} fill={index < 3 ? "#6366f1" : "#4f46e5aa"} />
                          ))}
                          <LabelList dataKey="count" position="right" fill="#93a0c8" fontSize={11} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Best match</div>
                    <div className="card-sub">Highest scoring pairing</div>
                  </div>
                  <IconTarget width={16} height={16} style={{ color: "var(--muted-2)" }} />
                </div>

                {bestMatch ? (
                  <div className="stack" style={{ alignItems: "center", gap: 12 }}>
                    <ScoreRing value={bestMatch.score} label="Match" size={128} />
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontWeight: 650, fontSize: 14 }}>{bestMatch.title}</div>
                      <div className="tiny muted" style={{ marginTop: 3 }}>{bestMatch.company}</div>
                      <div className="tiny" style={{ marginTop: 8, color: "var(--muted)" }}>{bestMatch.verdict}</div>
                    </div>
                    <button
                      className="btn btn-sm"
                      onClick={() => navigate(`/resumes/${bestMatch.resume_id}`)}
                    >
                      View analysis
                    </button>
                  </div>
                ) : (
                  <Empty title="No matches yet" hint="Upload a resume — it is matched against every job automatically." />
                )}
              </div>
            </div>

            <div className="grid grid-2">
              <div className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Recent analyses</div>
                    <div className="card-sub">Click a row to open the full report</div>
                  </div>
                </div>

                {data.recent.length === 0 ? (
                  <Empty
                    title="Nothing here yet"
                    hint="Analyze your first resume to populate the dashboard."
                    action={<Link className="btn btn-primary btn-sm" to="/analyze">Analyze a resume</Link>}
                  />
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Candidate</th>
                        <th>Predicted role</th>
                        <th>ATS</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent.map((row) => (
                        <tr key={row.id} onClick={() => navigate(`/resumes/${row.id}`)}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{row.candidate_name || row.filename}</div>
                            <div className="tiny muted">{row.skill_count} skills</div>
                          </td>
                          <td className="small">{row.predicted_role || "—"}</td>
                          <td>
                            <span className={`badge badge-${scoreTone(row.quality_score)}`}>
                              {Math.round(row.quality_score ?? 0)}
                            </span>
                          </td>
                          <td className="tiny muted">{formatDate(row.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Predicted role distribution</div>
                    <div className="card-sub">Logistic Regression classifier output</div>
                  </div>
                  <IconSpark width={16} height={16} style={{ color: "var(--muted-2)" }} />
                </div>

                {data.role_distribution.length === 0 ? (
                  <Empty title="No predictions yet" hint="The classifier needs at least one analyzed resume." />
                ) : (
                  <div className="row" style={{ gap: 18, alignItems: "center" }}>
                    <div style={{ width: 168, height: 168 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.role_distribution}
                            dataKey="count"
                            nameKey="role"
                            innerRadius={44}
                            outerRadius={76}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {data.role_distribution.map((_, index) => (
                              <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "#121933",
                              border: "1px solid rgba(120,137,190,.28)",
                              borderRadius: 10,
                              fontSize: 12,
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="stack" style={{ gap: 8, flex: 1 }}>
                      {data.role_distribution.map((row, index) => (
                        <div className="row-between" key={row.role}>
                          <span className="row" style={{ gap: 8 }}>
                            <span
                              style={{
                                width: 8, height: 8, borderRadius: 3,
                                background: PIE_COLORS[index % PIE_COLORS.length],
                              }}
                            />
                            <span className="small">{row.role}</span>
                          </span>
                          <span className="tiny muted">{row.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Ranked job matches</div>
                  <div className="card-sub">Resume ⇄ job description similarity, skill coverage and keyword density</div>
                </div>
                <Link className="btn btn-sm" to="/jobs">Manage jobs</Link>
              </div>

              {data.best_matches.length === 0 ? (
                <Empty title="No comparisons yet" hint="Add a job description, then match your resume against it." />
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>Job</th>
                      <th>Company</th>
                      <th style={{ width: 200 }}>Match</th>
                      <th>Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.best_matches.map((row) => (
                      <tr key={`${row.resume_id}-${row.job_id}`} onClick={() => navigate(`/resumes/${row.resume_id}`)}>
                        <td style={{ fontWeight: 600 }}>{row.title}</td>
                        <td className="small muted">{row.company}</td>
                        <td>
                          <div className="row" style={{ gap: 9 }}>
                            <span className="bar-track" style={{ flex: 1 }}>
                              <span
                                className="bar-fill"
                                style={{
                                  width: `${row.score}%`,
                                  background:
                                    row.score >= 70
                                      ? "linear-gradient(90deg,#34d399,#22d3ee)"
                                      : row.score >= 50
                                        ? "linear-gradient(90deg,#fbbf24,#f59e0b)"
                                        : "linear-gradient(90deg,#f87171,#fb7185)",
                                }}
                              />
                            </span>
                            <span className="pill-score tiny">{row.score}%</span>
                          </div>
                        </td>
                        <td className="tiny muted">{row.verdict}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
