import React from "react";

/** Horizontal progress bars used for score breakdowns. */
export function Bars({ items, max = 100 }) {
  return (
    <div>
      {items.map((item) => {
        const value = Number(item.value) || 0;
        const pct = Math.min(100, (value / (item.max || max)) * 100);
        const color =
          item.color ||
          (pct >= 80 ? "linear-gradient(90deg,#34d399,#22d3ee)"
            : pct >= 55 ? "linear-gradient(90deg,#fbbf24,#f59e0b)"
            : "linear-gradient(90deg,#f87171,#fb7185)");
        return (
          <div className="bar-row" key={item.label}>
            <span className="bar-label" title={item.label}>{item.label}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${pct}%`, background: color }} />
            </span>
            <span className="bar-value">
              {item.display ?? `${Math.round(value)}${item.suffix ?? ""}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default Bars;
