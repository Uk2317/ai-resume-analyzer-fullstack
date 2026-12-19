"""High level orchestration used by the FastAPI layer."""

from __future__ import annotations

from . import insights, matcher, parser, predictor
from . import skills as skill_lib


def analyze_bytes(data: bytes, filename: str, job: dict | None = None) -> dict:
    parsed = parser.parse(data, filename)
    return analyze_text(parsed["text"], filename=filename, job=job, parsed=parsed)


def analyze_text(
    text: str,
    filename: str = "pasted-text",
    job: dict | None = None,
    parsed: dict | None = None,
) -> dict:
    if parsed is None:
        cleaned = parser.clean_text(text)
        parsed = {
            "text": cleaned,
            "name": parser.candidate_name(cleaned),
            "contact": parser.contact_info(cleaned),
            "sections": parser.detect_sections(cleaned),
            "experience_years": parser.experience_years(cleaned),
            "word_count": len(cleaned.split()),
            "char_count": len(cleaned),
            "bullet_count": cleaned.count("•") + cleaned.count("- "),
            "filename": filename,
        }

    detected = skill_lib.extract_skills(parsed["text"])
    detected_flat = skill_lib.flatten(detected)
    derived = [s for s in skill_lib.implied(detected_flat) if s not in detected_flat]
    flat = sorted(set(detected_flat) | set(derived))
    grouped = skill_lib.group_skills(flat)
    quality = matcher.quality_report(parsed, grouped)
    role = predictor.predict_role(parsed["text"])

    result = {
        "filename": filename,
        "candidate": {
            "name": parsed["name"],
            "email": parsed["contact"]["email"],
            "phone": parsed["contact"]["phone"],
            "linkedin": parsed["contact"]["linkedin"],
            "github": parsed["contact"]["github"],
        },
        "stats": {
            "word_count": parsed["word_count"],
            "char_count": parsed["char_count"],
            "experience_years": parsed["experience_years"],
            "sections": parsed["sections"],
        },
        "skills_by_category": grouped,
        "skills": flat,
        "skills_detected": detected_flat,
        "implied_skills": derived,
        "skill_count": len(flat),
        "quality": quality,
        "role_prediction": role,
        "roadmap": insights.roadmap(
            [s for s in role.get("core_skills", []) if s not in flat]
        ),
        "text_preview": parsed["text"][:1500],
        "text": parsed["text"][:20000],
    }

    if job:
        result["match"] = matcher.match_report(parsed["text"], flat, job)
        result["match"]["roadmap"] = insights.roadmap(result["match"]["missing_skills"])

    return result


def match_only(resume_text: str, job: dict) -> dict:
    grouped = skill_lib.extract_skills(resume_text)
    flat = skill_lib.flatten(grouped)
    flat = sorted(set(flat) | set(skill_lib.implied(flat)))
    result = matcher.match_report(resume_text, flat, job)
    result["roadmap"] = insights.roadmap(result["missing_skills"])
    return result
