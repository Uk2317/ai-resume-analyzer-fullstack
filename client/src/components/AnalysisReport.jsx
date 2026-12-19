import React, { useState } from "react";
import ScoreRing from "./ScoreRing.jsx";
import Bars from "./Bars.jsx";
import SkillGroups from "./SkillGroups.jsx";
import { IconAlert, IconCheck, IconSpark, IconTarget } from "./Icons.jsx";

const toneClass = (score) => (score >= 80 ? "badge-green" : score >= 60 ? "badge-amber" : "badge-red");

function MatchCard({ match, expanded, onToggle }) {
  const tone = match.score >= 70 ? "#34d399" : match.score >= 50 ? "#fbbf24" : "#f87171";

  return (
    <div className="card" style={{ padding: 16, borderColor: expanded ? "var(--border-strong)" : undefined }}>
      <div className="row-between" style={{ alignItems: "flex-start" }}>
        <div>
          <div style={{ fontWeight: 650, fontSize: 13.5 }}>{match.job_title}</div>
          <div className="tiny muted" style={{ marginTop: 2 }}>{match.company}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 22, fontWeight: 750, color: tone, letterSpacing: "-.03em" }}>
            {Math.round(match.score)}%
          </div>
          <div className="tiny muted">match</div>
        </div>
      </div>

      <div className="bar-track" style={{ margin: "11px 0 9px" }}>
        <div
          className="bar-fill"
          style={{
            width: `${match.score}%`,
            background:
              match.score >= 70
                ? "linear-gradient(90deg,#34d399,#22d3ee)"
                : match.score >= 50
                  ? "linear-gradient(90deg,#fbbf24,#f59e0b)"
                  : "linear-gradient(90deg,#f87171,#fb7185)",
          }}
        />
      </div>

      <div className="row-between">
        <span className="tiny muted">{match.verdict}</span>
        <button className="btn btn-ghost btn-sm" style={{ padding: "3px 8px" }} onClick={onToggle}>
          {expanded ? "Hide" : "Details"}
        </button>
      </div>

      {expanded && (
        <>
          <div className="divider" />
          <div className="grid grid-3" style={{ gap: 10, marginBottom: 14 }}>
            {[
              ["Skill coverage", match.breakdown.skill_coverage],
              ["Text similarity", match.breakdown.text_similarity],
              ["Keyword density", match.breakdown.keyword_density],
            ].map(([label, value]) => (
              <div key={label}>
                <div className="tiny muted">{label}</div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{value}%</div>
              </div>
            ))}
          </div>

          <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>
            Matched skills ({match.matched_skills.length}/{match.required_skills.length})
          </div>
          <div className="chip-row" style={{ marginBottom: 12 }}>
            {match.matched_skills.length === 0 ? (
              <span className="tiny muted">None</span>
            ) : (
              match.matched_skills.map((skill) => (
                <span className="chip chip-green" key={skill}>{skill}</span>
              ))
            )}
          </div>

          {match.missing_skills.length > 0 && (
            <>
              <div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Missing skills</div>
              <div className="chip-row">
                {match.missing_skills.map((skill) => (
                  <span className="chip chip-red" key={skill}>{skill}</span>
                ))}
              </div>
            </>
          )}

          {match.roadmap?.length > 0 && (
            <>
              <div className="divider" />
              <div className="small" style={{ fontWeight: 600, marginBottom: 8 }}>Close the gap</div>
              <div className="stack" style={{ gap: 9 }}>
                {match.roadmap.slice(0, 4).map((step) => (
                  <div key={step.skill} className="row" style={{ alignItems: "flex-start", gap: 9 }}>
                    <span className="badge badge-brand" style={{ flexShrink: 0 }}>{step.skill}</span>
                    <span className="tiny muted" style={{ lineHeight: 1.5 }}>{step.action}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function AnalysisReport({ analysis, matches = [] }) {
  const [openMatch, setOpenMatch] = useState(matches[0]?.job_id ?? null);

  if (!analysis) return null;
  const quality = analysis.quality || {};
  const role = analysis.role_prediction || {};
  const candidate = analysis.candidate || {};
  const stats = analysis.stats || {};

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* summary header */}
      <div className="card">
        <div className="row-between" style={{ flexWrap: "wrap", gap: 16 }}>
          <div>
            <div className="row" style={{ gap: 10, marginBottom: 6 }}>
              <h2 style={{ fontSize: 19 }}>{candidate.name || "Candidate"}</h2>
              <span className={`badge ${toneClass(quality.score)}`}>{quality.grade || "Scored"}</span>
            </div>
            <div className="row small muted" style={{ flexWrap: "wrap", gap: 14 }}>
              {candidate.email && <span>{candidate.email}</span>}
              {candidate.phone && <span>{candidate.phone}</span>}
              {candidate.github && (
                <a href={candidate.github} target="_blank" rel="noreferrer" style={{ color: "#a5b4fc" }}>
                  GitHub ↗
                </a>
              )}
              {candidate.linkedin && (
                <a href={candidate.linkedin} target="_blank" rel="noreferrer" style={{ color: "#a5b4fc" }}>
                  LinkedIn ↗
                </a>
              )}
            </div>
            <div className="chip-row" style={{ marginTop: 12 }}>
              <span className="chip chip-muted">{stats.word_count} words</span>
              <span className="chip chip-muted">{analysis.skill_count} skills</span>
              <span className="chip chip-muted">{stats.experience_years} yrs experience</span>
              <span className="chip">{role.predicted_role}</span>
            </div>
          </div>

          <div className="row" style={{ gap: 20 }}>
            <ScoreRing value={quality.score} label="ATS score" size={118} />
            <ScoreRing value={role.confidence} label="Role conf." size={118} tone="#8b5cf6" />
          </div>
        </div>
      </div>

      <div className="grid grid-2-1">
        {/* score breakdown */}
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Score breakdown</div>
              <div className="card-sub">Weighted ATS criteria — every point is explainable</div>
            </div>
            <span className="badge badge-brand">{quality.score}/100</span>
          </div>
          <Bars
            items={(quality.criteria || []).map((criterion) => ({
              label: criterion.label,
              value: criterion.score,
              max: criterion.max,
              display: `${Math.round(criterion.score)}/${criterion.max}`,
            }))}
          />

          <div className="divider" />
          <div className="grid grid-2" style={{ gap: 14 }}>
            <div>
              <div className="tiny muted" style={{ marginBottom: 6 }}>Action verbs found</div>
              <div className="chip-row">
                {(quality.action_verbs || []).slice(0, 8).map((verb) => (
                  <span className="chip chip-green" key={verb}>{verb}</span>
                ))}
                {(!quality.action_verbs || quality.action_verbs.length === 0) && (
                  <span className="tiny muted">None detected</span>
                )}
              </div>
            </div>
            <div>
              <div className="tiny muted" style={{ marginBottom: 6 }}>Weak phrases</div>
              <div className="chip-row">
                {(quality.weak_phrases || []).map((phrase) => (
                  <span className="chip chip-red" key={phrase}>{phrase}</span>
                ))}
                {(!quality.weak_phrases || quality.weak_phrases.length === 0) && (
                  <span className="chip chip-green">No filler phrases 🎉</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* role prediction */}
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Role prediction</div>
              <div className="card-sub">ML classifier confidence</div>
            </div>
            <IconTarget width={16} height={16} style={{ color: "var(--muted-2)" }} />
          </div>

          <Bars
            items={(role.distribution || []).map((item) => ({
              label: item.role,
              value: item.confidence,
              max: 100,
              suffix: "%",
              color:
                item.role === role.predicted_role
                  ? "linear-gradient(90deg,#6366f1,#22d3ee)"
                  : "linear-gradient(90deg,rgba(120,137,190,.55),rgba(120,137,190,.3))",
            }))}
          />

          {role.role_summary && (
            <>
              <div className="divider" />
              <p className="tiny muted" style={{ lineHeight: 1.6 }}>{role.role_summary}</p>
            </>
          )}

          {role.core_skills?.length > 0 && (
            <>
              <div className="tiny muted" style={{ margin: "14px 0 7px", fontWeight: 600 }}>
                Typical skills for {role.predicted_role}
              </div>
              <div className="chip-row">
                {role.core_skills.map((skill) => (
                  <span
                    key={skill}
                    className={
                      (analysis.skills_by_category
                        ? Object.values(analysis.skills_by_category).flat()
                        : []
                      ).includes(skill)
                        ? "chip chip-green"
                        : "chip chip-muted"
                    }
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-2-1">
        {/* skills */}
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Skills detected</div>
              <div className="card-sub">
                {analysis.skills_detected?.length || 0} explicit · {analysis.implied_skills?.length || 0} implied by other skills
              </div>
            </div>
            <span className="badge">{analysis.skill_count}</span>
          </div>
          <SkillGroups grouped={analysis.skills_by_category} implied={analysis.implied_skills} />
        </div>

        {/* suggestions */}
        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Fix these next</div>
              <div className="card-sub">Ranked by score impact</div>
            </div>
            <IconAlert width={16} height={16} style={{ color: "var(--amber)" }} />
          </div>

          {(quality.suggestions || []).length === 0 ? (
            <div className="row" style={{ gap: 9 }}>
              <IconCheck width={16} height={16} style={{ color: "var(--green)" }} />
              <span className="small">No blocking issues — this resume is ready to send.</span>
            </div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {quality.suggestions.map((suggestion, index) => (
                <div key={index} className="row" style={{ alignItems: "flex-start", gap: 10 }}>
                  <span
                    className="badge"
                    style={{ flexShrink: 0, padding: "2px 7px", fontSize: 10 }}
                  >
                    {index + 1}
                  </span>
                  <span className="small muted" style={{ lineHeight: 1.55 }}>{suggestion}</span>
                </div>
              ))}
            </div>
          )}

          {analysis.roadmap?.length > 0 && (
            <>
              <div className="divider" />
              <div className="row" style={{ gap: 8, marginBottom: 10 }}>
                <IconSpark width={15} height={15} style={{ color: "var(--brand)" }} />
                <span className="small" style={{ fontWeight: 600 }}>Suggested roadmap</span>
              </div>
              <div className="stack" style={{ gap: 9 }}>
                {analysis.roadmap.slice(0, 4).map((step) => (
                  <div key={step.skill}>
                    <div className="tiny" style={{ fontWeight: 600, color: "#c7d2fe" }}>{step.skill}</div>
                    <div className="tiny muted" style={{ lineHeight: 1.5 }}>{step.action}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* matches */}
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Job matches</div>
            <div className="card-sub">
              {matches.length > 0
                ? `Ranked against ${matches.length} job description${matches.length > 1 ? "s" : ""}`
                : "No jobs to compare against yet"}
            </div>
          </div>
          <span className="badge badge-brand">
            best {matches.length ? Math.round(matches[0].score) : 0}%
          </span>
        </div>

        {matches.length === 0 ? (
          <p className="small muted">
            Add a job description on the Jobs page, then re-run the match to see fit scores.
          </p>
        ) : (
          <div className="grid grid-2" style={{ gap: 12 }}>
            {matches.map((match) => (
              <MatchCard
                key={match.job_id}
                match={match}
                expanded={openMatch === match.job_id}
                onToggle={() => setOpenMatch(openMatch === match.job_id ? null : match.job_id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
