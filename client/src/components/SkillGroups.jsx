import React from "react";

const CATEGORY_TONE = {
  Frontend: "chip",
  Backend: "chip",
  Database: "chip",
  "AI/ML": "chip",
  "DevOps & Cloud": "chip-muted",
  "Soft Skills": "chip-muted",
};

export default function SkillGroups({ grouped, implied = [] }) {
  const entries = Object.entries(grouped || {});
  if (entries.length === 0) {
    return <p className="small muted">No recognised skills found. Add a dedicated Skills section.</p>;
  }
  const impliedSet = new Set(implied);

  return (
    <div className="stack" style={{ gap: 14 }}>
      {entries.map(([category, skills]) => (
        <div key={category}>
          <div className="row-between" style={{ marginBottom: 7 }}>
            <span className="tiny" style={{ fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--muted-2)" }}>
              {category}
            </span>
            <span className="tiny muted">{skills.length}</span>
          </div>
          <div className="chip-row">
            {skills.map((skill) => (
              <span
                key={skill}
                className={impliedSet.has(skill) ? "chip chip-muted" : CATEGORY_TONE[category] || "chip"}
                title={impliedSet.has(skill) ? "Implied by another skill on your resume" : undefined}
              >
                {skill}
                {impliedSet.has(skill) ? <span style={{ opacity: 0.6 }}>·</span> : null}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
