"""
Scoring engine.

Two independent scores are produced:

1. `quality`  – an explainable, rule based ATS/recruiter quality score (0-100).
2. `match`    – resume <-> job-description fit, combining
                * skill coverage  (weighted overlap of required skills)
                * TF-IDF cosine similarity of full text
                * keyword density of the job's must-have terms
"""

from __future__ import annotations

import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from . import skills as skill_lib

ACTION_VERBS = {
    "built", "developed", "designed", "implemented", "created", "engineered",
    "led", "launched", "optimised", "optimized", "improved", "reduced",
    "increased", "automated", "deployed", "integrated", "migrated", "refactored",
    "architected", "delivered", "collaborated", "mentored", "analysed", "analyzed",
    "trained", "scaled", "shipped", "maintained", "debugged", "tested", "owned",
}

WEAK_PHRASES = [
    "responsible for", "worked on", "helped with", "duties included",
    "hard worker", "team player", "good communication skills", "familiar with",
]


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def quality_report(parsed: dict, grouped_skills: dict[str, list[str]]) -> dict:
    """Rule-based resume quality score with per-criterion breakdown."""
    text = parsed["text"]
    lowered = text.lower()
    words = parsed["word_count"]
    sections = parsed["sections"]
    contact = parsed["contact"]

    bullet_lines = parsed["bullet_count"]
    numbers = len(re.findall(r"\b\d+\s*(?:%|percent|x|k|m|users|ms|s\b|hours|days)", lowered))
    verbs_found = sorted({w for w in ACTION_VERBS if re.search(rf"\b{w}\b", lowered)})
    weak_found = [p for p in WEAK_PHRASES if p in lowered]
    skills_total = sum(len(v) for v in grouped_skills.values())

    criteria = [
        {
            "key": "length",
            "label": "Resume length",
            "score": 10 if 300 <= words <= 900 else 7 if 180 <= words <= 1100 else 3,
            "max": 10,
            "hint": f"{words} words. 1 page (~350-700 words) is ideal for freshers.",
        },
        {
            "key": "contact",
            "label": "Contact details",
            "score": sum(
                2.5 for k in ("email", "phone", "linkedin", "github") if contact.get(k)
            ),
            "max": 10,
            "hint": "Add email, phone, LinkedIn and GitHub so recruiters can reach you.",
        },
        {
            "key": "sections",
            "label": "Standard sections",
            "score": round(
                15 * sum(1 for s in ("summary", "experience", "education", "skills", "projects") if sections.get(s)) / 5, 1
            ),
            "max": 15,
            "hint": "Use clear headings: Summary, Skills, Experience, Projects, Education.",
        },
        {
            "key": "skills",
            "label": "Technical skills coverage",
            "score": _clamp(skills_total * 1.1, 0, 20),
            "max": 20,
            "hint": f"{skills_total} recognised skills. Add the tools you actually use.",
        },
        {
            "key": "action_verbs",
            "label": "Strong action verbs",
            "score": _clamp(len(verbs_found) * 1.4, 0, 12),
            "max": 12,
            "hint": f"{len(verbs_found)} action verbs found (Built, Designed, Optimised...).",
        },
        {
            "key": "impact",
            "label": "Quantified impact",
            "score": _clamp(numbers * 2.2, 0, 13),
            "max": 13,
            "hint": f"{numbers} measurable results. Add numbers: %, users, latency, savings.",
        },
        {
            "key": "readability",
            "label": "Readability & bullets",
            "score": 10 if bullet_lines >= 8 else 6 if bullet_lines >= 3 else 2,
            "max": 10,
            "hint": f"{bullet_lines} bullet points detected. Bullets beat paragraphs.",
        },
        {
            "key": "keywords",
            "label": "Keyword hygiene",
            "score": 10 - min(6, len(weak_found) * 1.5),
            "max": 10,
            "hint": "Replace generic phrases like 'responsible for' with achievements.",
        },
    ]

    total = round(sum(c["score"] for c in criteria))
    grade = (
        "Excellent" if total >= 85 else "Strong" if total >= 70 else
        "Average" if total >= 55 else "Needs work"
    )

    suggestions: list[str] = []
    for criterion in sorted(criteria, key=lambda c: c["score"] / c["max"]):
        if criterion["score"] / criterion["max"] < 0.75:
            suggestions.append(criterion["hint"])
    if not contact.get("github"):
        suggestions.append("Add a GitHub profile link — recruiters click it for full stack roles.")
    if not sections.get("projects"):
        suggestions.append(
            "Add a Projects section describing one end-to-end project: problem, stack, impact."
        )
    if len(verbs_found) < 6:
        suggestions.append(
            "Start every bullet with a strong verb: Built, Designed, Deployed, Optimised, Automated."
        )
    if numbers < 3:
        suggestions.append(
            "Quantify at least 3 bullets (e.g. 'reduced API latency by 40% for 5k daily users')."
        )
    if "ai" not in lowered and "machine learning" not in lowered:
        suggestions.append(
            "Add an AI/ML project or component — heavily weighted for Full Stack + AI roles."
        )

    return {
        "score": total,
        "grade": grade,
        "criteria": criteria,
        "action_verbs": verbs_found,
        "weak_phrases": weak_found,
        "quantified_statements": numbers,
        "suggestions": suggestions[:8],
    }


def _required_skills_from_job(job: dict) -> list[str]:
    if job.get("required_skills"):
        return skill_lib.normalise_skill_list(job["required_skills"])
    extracted = skill_lib.extract_skills(job.get("description", ""))
    return skill_lib.flatten(extracted)


def match_report(
    resume_text: str,
    resume_skills: list[str],
    job: dict,
) -> dict:
    """Compare a resume against a job description."""
    job_text = " ".join(
        str(x) for x in [job.get("title", ""), job.get("description", ""),
                         " ".join(job.get("required_skills") or [])]
    ).strip()

    required = _required_skills_from_job(job)
    if not required:
        required = skill_lib.flatten(skill_lib.extract_skills(job_text))

    resume_set = set(resume_skills)
    matched = [s for s in required if s in resume_set]
    missing = [s for s in required if s not in resume_set]
    extra = sorted(resume_set - set(required))

    skill_coverage = (len(matched) / len(required) * 100) if required else 0.0

    vectorizer = TfidfVectorizer(
        stop_words="english", ngram_range=(1, 2), min_df=1, sublinear_tf=True
    )
    try:
        matrix = vectorizer.fit_transform([resume_text, job_text])
        similarity = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    except ValueError:
        similarity = 0.0

    # keyword density: how many of the job's top TF-IDF terms appear in the resume
    resume_lower = resume_text.lower()
    keywords = []
    try:
        feature_names = vectorizer.get_feature_names_out()
        job_row = matrix[1].toarray()[0]
        ranked = sorted(zip(feature_names, job_row), key=lambda kv: -kv[1])[:40]
        keywords = [term for term, weight in ranked if weight > 0][:25]
    except Exception:  # noqa: BLE001 - similarity is optional
        keywords = []

    hits = [k for k in keywords if k in resume_lower]
    density = (len(hits) / len(keywords) * 100) if keywords else 0.0

    # Raw cosine similarity between a 1-page resume and a short JD usually lands
    # between 0.05 and 0.45, so it is scaled into a comparable 0-100 band.
    similarity_band = min(100.0, similarity * 100 * 2.2)

    score = round(
        0.60 * skill_coverage + 0.25 * similarity_band + 0.15 * density, 1
    )

    if score >= 80:
        verdict = "Excellent match — apply immediately"
    elif score >= 65:
        verdict = "Strong match — apply, tailor the summary"
    elif score >= 45:
        verdict = "Partial match — close the skill gaps below"
    else:
        verdict = "Weak match — build the missing core skills first"

    priority_missing = [s for s in missing if skill_lib.SKILL_CATEGORY.get(s) in ("Frontend", "Backend", "Database", "AI/ML")]

    return {
        "job_id": job.get("id"),
        "job_title": job.get("title"),
        "company": job.get("company"),
        "score": score,
        "verdict": verdict,
        "breakdown": {
            "skill_coverage": round(skill_coverage, 1),
            "text_similarity": round(similarity * 100, 1),
            "similarity_band": round(similarity_band, 1),
            "keyword_density": round(density, 1),
        },
        "required_skills": required,
        "matched_skills": matched,
        "missing_skills": missing,
        "priority_missing_skills": priority_missing[:8],
        "bonus_skills": extra[:12],
        "matched_keywords": hits[:20],
    }
