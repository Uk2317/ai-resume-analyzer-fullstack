"""Role prediction using the trained TF-IDF + Logistic Regression pipeline."""

from __future__ import annotations

import threading

import joblib

from .train import MODEL_FILE, load_profiles, train

_lock = threading.Lock()
_cache: dict | None = None


def _load() -> dict:
    global _cache
    if _cache is not None:
        return _cache
    with _lock:
        if _cache is not None:
            return _cache
        if not MODEL_FILE.exists():
            train(verbose=False)
        bundle = joblib.load(MODEL_FILE)
        _cache = bundle
        return _cache


def reload_model() -> None:
    global _cache
    with _lock:
        _cache = None


def role_distribution(resume_text: str, top_k: int = 5) -> list[dict]:
    bundle = _load()
    pipeline = bundle["pipeline"]
    probabilities = pipeline.predict_proba([resume_text])[0]
    classes = list(pipeline.classes_)

    ranked = sorted(zip(classes, probabilities), key=lambda kv: -kv[1])[:top_k]
    return [
        {"role": str(role), "confidence": round(float(prob) * 100, 1)}
        for role, prob in ranked
    ]


def predict_role(resume_text: str) -> dict:
    distribution = role_distribution(resume_text, top_k=5)
    best = distribution[0]
    profiles = {p["title"]: p for p in load_profiles()}
    profile = profiles.get(best["role"], {})
    return {
        "predicted_role": best["role"],
        "confidence": best["confidence"],
        "distribution": distribution,
        "role_summary": profile.get("summary"),
        "core_skills": profile.get("core_skills", []),
    }
