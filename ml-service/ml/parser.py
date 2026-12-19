"""Resume file parsing: PDF / DOCX / TXT -> plain text + structured fields."""

from __future__ import annotations

import io
import re
from datetime import datetime

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_CANDIDATE_RE = re.compile(r"\+?\d[\d\s().-]{7,18}\d")
LINKEDIN_RE = re.compile(r"(?:https?://)?(?:www\.)?linkedin\.com/[A-Za-z0-9_/\-%.]+", re.I)
GITHUB_RE = re.compile(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_/\-%.]+", re.I)

SECTION_ALIASES = {
    "summary": ["summary", "objective", "profile", "about me", "professional summary"],
    "experience": ["experience", "work experience", "employment", "professional experience",
                   "internship", "internships"],
    "education": ["education", "academics", "academic background", "qualification"],
    "skills": ["skills", "technical skills", "core competencies", "technologies"],
    "projects": ["projects", "personal projects", "academic projects", "key projects"],
    "certifications": ["certifications", "certificates", "courses", "licenses"],
    "achievements": ["achievements", "awards", "honors", "accomplishments"],
}


def extract_text(filename: str, data: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        return _pdf_text(data)
    if name.endswith(".docx"):
        return _docx_text(data)
    if name.endswith((".txt", ".md")):
        return data.decode("utf-8", errors="replace")
    # last resort: try utf-8, then pdf
    try:
        text = data.decode("utf-8")
        if text.strip():
            return text
    except UnicodeDecodeError:
        pass
    return _pdf_text(data)


def _pdf_text(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages = [(page.extract_text() or "") for page in reader.pages]
    text = "\n".join(pages)
    if not text.strip():
        raise ValueError(
            "Could not read text from this PDF. It may be an image/scan — "
            "please upload a text-based PDF, DOCX or TXT file."
        )
    return text


def _docx_text(data: bytes) -> str:
    import docx

    document = docx.Document(io.BytesIO(data))
    parts = [p.text for p in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            parts.append(" | ".join(cell.text for cell in row.cells))
    return "\n".join(parts)


def clean_text(text: str) -> str:
    text = text.replace("\r", "\n").replace("\u00a0", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def contact_info(text: str) -> dict:
    email = EMAIL_RE.search(text)
    phones = []
    for match in PHONE_CANDIDATE_RE.finditer(text):
        candidate = match.group(0).strip()
        digits = re.sub(r"\D", "", candidate)
        # a real number has 10-13 digits (country code included) and no date-range look
        if 10 <= len(digits) <= 13 and not re.fullmatch(r"20\d{2}[\s.-]*20\d{2}", candidate):
            phones.append(candidate)
    linkedin = LINKEDIN_RE.search(text)
    github = GITHUB_RE.search(text)
    return {
        "email": email.group(0) if email else None,
        "phone": phones[0] if phones else None,
        "linkedin": ("https://" + linkedin.group(0).replace("https://", "").replace("http://", ""))
        if linkedin else None,
        "github": ("https://" + github.group(0).replace("https://", "").replace("http://", ""))
        if github else None,
    }


def candidate_name(text: str) -> str | None:
    """Heuristic: first non-empty line that looks like a person's name."""
    for line in text.split("\n")[:6]:
        line = line.strip().strip("|-,•")
        if not line or EMAIL_RE.search(line) or any(ch.isdigit() for ch in line):
            continue
        words = line.split()
        if 1 < len(words) <= 4 and len(line) <= 45 and all(w[0].isupper() for w in words if w):
            return line
    return None


def detect_sections(text: str) -> dict[str, bool]:
    lowered = text.lower()
    found = {}
    for section, aliases in SECTION_ALIASES.items():
        hits = 0
        for alias in aliases:
            if re.search(rf"(?m)^[\s\-•*#]*{re.escape(alias)}\b", lowered):
                hits += 1
            elif re.search(rf"\b{re.escape(alias)}\b\s*[:\-]", lowered):
                hits += 1
        found[section] = hits > 0
    return found


def experience_years(text: str) -> float:
    """Rough total-experience estimate from date ranges like 2021 - 2024 / Present."""
    year_re = re.compile(
        r"(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?"
        r"(20\d{2}|19\d{2})\s*(?:-|–|—|to)\s*"
        r"((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?"
        r"(20\d{2}|19\d{2}|present|current|till date|now)",
        re.IGNORECASE,
    )
    current_year = datetime.now().year
    total = 0.0
    seen: list[tuple[int, int]] = []
    for m in year_re.finditer(text):
        start = int(m.group(1))
        end_raw = m.group(3)
        end = current_year if not end_raw.isdigit() else int(end_raw)
        if end < start:
            continue
        seen.append((start, end))
        total += max(0.0, (end - start))
    # de-duplicate overlapping, wildly repeated ranges
    if seen and total > 45:
        total = max(e - s for s, e in seen)
    months = re.findall(r"(\d+)\s*\+?\s*(?:months?|mos?)\b", text, re.I)
    if months and total == 0:
        total = max(int(m) for m in months) / 12
    return round(total, 1)


def parse(data: bytes, filename: str) -> dict:
    raw = extract_text(filename, data)
    text = clean_text(raw)
    words = re.findall(r"[A-Za-z][A-Za-z'+#.-]*", text)
    return {
        "text": text,
        "name": candidate_name(text),
        "contact": contact_info(text),
        "sections": detect_sections(text),
        "experience_years": experience_years(text),
        "word_count": len(words),
        "char_count": len(text),
        "bullet_count": len(re.findall(r"(?m)^[\s]*[•\-*\u2022\u25cf\u2023]", text)),
        "filename": filename,
    }
