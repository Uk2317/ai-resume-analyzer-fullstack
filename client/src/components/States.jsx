import React from "react";

export function Loader({ text = "Loading…" }) {
  return (
    <div className="loader-row">
      <span className="spinner" />
      <span>{text}</span>
    </div>
  );
}

export function Empty({ title, hint, action }) {
  return (
    <div className="empty">
      <div style={{ fontSize: 15, fontWeight: 600, color: "var(--text)", marginBottom: 6 }}>{title}</div>
      {hint ? <div>{hint}</div> : null}
      {action ? <div style={{ marginTop: 16 }}>{action}</div> : null}
    </div>
  );
}

export function ErrorBox({ message }) {
  return message ? <div className="error-box">{message}</div> : null;
}
