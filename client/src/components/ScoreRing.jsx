import React from "react";

/**
 * Circular score gauge drawn with SVG (no chart dependency).
 */
export default function ScoreRing({
  value = 0,
  size = 132,
  thickness = 11,
  label = "Score",
  caption,
  tone,
}) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - safe / 100);

  const resolvedTone =
    tone || (safe >= 80 ? "#34d399" : safe >= 60 ? "#fbbf24" : "#f87171");
  const id = React.useId();

  return (
    <div className="ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={resolvedTone} />
            <stop offset="100%" stopColor={resolvedTone} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={thickness}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#ring-${id})`}
          strokeWidth={thickness}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="ring-center">
        <div className="ring-score" style={{ color: resolvedTone }}>
          {Math.round(safe)}
        </div>
        <div className="ring-label">{label}</div>
        {caption ? <div className="tiny muted" style={{ marginTop: 3 }}>{caption}</div> : null}
      </div>
    </div>
  );
}
