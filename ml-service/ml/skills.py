"""
Skill taxonomy + alias normalisation.

A hand-curated taxonomy is used instead of a black-box model so that every
prediction the API returns can be explained to the user.
"""

from __future__ import annotations

import re

# category -> canonical skills
SKILL_TAXONOMY: dict[str, list[str]] = {
    "Frontend": [
        "HTML", "CSS", "JavaScript", "TypeScript", "React", "Redux", "Next.js",
        "Vue.js", "Angular", "Tailwind CSS", "Bootstrap", "Sass", "Responsive Design",
        "Webpack", "Vite", "Jest", "React Testing Library", "Figma", "Accessibility",
    ],
    "Backend": [
        "Node.js", "Express.js", "REST API", "GraphQL", "Python", "Django", "Flask",
        "FastAPI", "Java", "Spring Boot", "PHP", "Laravel", "C#", ".NET",
        "Authentication", "JWT", "Microservices", "WebSockets", "Redis", "Celery",
        "Message Queue", "Caching",
    ],
    "Database": [
        "SQL", "MySQL", "PostgreSQL", "MongoDB", "SQLite", "Database Design",
        "Normalization", "Query Optimization", "ORM", "Prisma", "Sequelize",
        "Stored Procedures", "Indexing", "ETL",
    ],
    "AI/ML": [
        "Machine Learning", "Deep Learning", "Scikit-learn", "TensorFlow", "PyTorch",
        "Keras", "Pandas", "NumPy", "NLP", "spaCy", "NLTK", "Transformers",
        "Hugging Face", "LLM", "Prompt Engineering", "RAG", "LangChain",
        "Computer Vision", "OpenCV", "Model Evaluation", "Feature Engineering",
        "Data Visualization", "Matplotlib", "Seaborn", "Statistics", "A/B Testing",
        "Jupyter", "Vector Database", "Data Cleaning",
    ],
    "DevOps & Cloud": [
        "Git", "GitHub", "Docker", "Kubernetes", "CI/CD", "AWS", "Azure", "GCP",
        "Linux", "Nginx", "Vercel", "Render", "Terraform", "Monitoring",
    ],
    "Soft Skills": [
        "Communication", "Teamwork", "Problem Solving", "Agile", "Scrum",
        "Leadership", "Ownership", "Mentoring", "Documentation",
    ],
}

# alias (lowercase) -> canonical skill
ALIASES: dict[str, str] = {
    "html5": "HTML", "css3": "CSS", "js": "JavaScript", "es6": "JavaScript",
    "ecmascript": "JavaScript", "ts": "TypeScript", "reactjs": "React",
    "react.js": "React", "react js": "React", "nextjs": "Next.js",
    "next js": "Next.js", "vue": "Vue.js", "vuejs": "Vue.js",
    "tailwind": "Tailwind CSS", "tailwindcss": "Tailwind CSS",
    "node": "Node.js", "nodejs": "Node.js", "node js": "Node.js",
    "express": "Express.js", "expressjs": "Express.js", "rest": "REST API",
    "restful api": "REST API", "rest apis": "REST API", "api development": "REST API",
    "py": "Python", "python3": "Python", "fast api": "FastAPI",
    "spring": "Spring Boot", "springboot": "Spring Boot", "dotnet": ".NET",
    "auth": "Authentication", "oauth": "Authentication", "json web token": "JWT",
    "micro service": "Microservices", "websocket": "WebSockets",
    "websockets": "WebSockets", "rabbitmq": "Message Queue", "kafka": "Message Queue",
    "postgres": "PostgreSQL", "postgresql": "PostgreSQL", "psql": "PostgreSQL",
    "mongo": "MongoDB", "mongodb": "MongoDB", "mssql": "SQL", "pl/sql": "SQL",
    "t-sql": "SQL", "sql server": "SQL", "db design": "Database Design",
    "database schema": "Database Design", "rdbms": "Database Design",
    "prisma orm": "Prisma", "sqlalchemy": "ORM", "mongoose": "ORM",
    "ml": "Machine Learning", "machine-learning": "Machine Learning",
    "ai/ml": "Machine Learning", "ai ml": "Machine Learning",
    "aiml": "Machine Learning", "artificial intelligence": "Machine Learning",
    "deep-learning": "Deep Learning", "dl": "Deep Learning", "sklearn": "Scikit-learn",
    "scikit learn": "Scikit-learn", "tensorflow 2": "TensorFlow",
    "torch": "PyTorch", "natural language processing": "NLP",
    "nlp": "NLP", "spacy": "spaCy", "nltk": "NLTK", "transformer": "Transformers",
    "huggingface": "Hugging Face", "large language model": "LLM",
    "large language models": "LLM", "llms": "LLM", "gpt": "LLM",
    "prompt engineering": "Prompt Engineering", "retrieval augmented generation": "RAG",
    "langchain": "LangChain", "cv": "Computer Vision", "opencv": "OpenCV",
    "model evaluation": "Model Evaluation", "feature engineering": "Feature Engineering",
    "data visualisation": "Data Visualization", "data viz": "Data Visualization",
    "matplotlib": "Matplotlib", "seaborn": "Seaborn", "stats": "Statistics",
    "a/b testing": "A/B Testing", "git": "Git", "github": "GitHub",
    "docker": "Docker", "k8s": "Kubernetes", "ci cd": "CI/CD", "cicd": "CI/CD",
    "aws": "AWS", "amazon web services": "AWS", "gcp": "GCP",
    "google cloud": "GCP", "linux": "Linux", "nginx": "Nginx",
    "communication skills": "Communication", "team player": "Teamwork",
    "problem-solving": "Problem Solving", "agile methodology": "Agile",
    "agile/scrum": "Agile", "mentorship": "Mentoring",
}

# Build a fast lookup: normalised term -> canonical skill
_CANONICAL_LOOKUP: dict[str, str] = {}
for _cat, _skills in SKILL_TAXONOMY.items():
    for _s in _skills:
        _CANONICAL_LOOKUP[_s.lower()] = _s
_CANONICAL_LOOKUP.update({k: v for k, v in ALIASES.items()})

SKILL_CATEGORY: dict[str, str] = {
    s: cat for cat, skills in SKILL_TAXONOMY.items() for s in skills
}

ALL_SKILLS: list[str] = sorted(SKILL_CATEGORY.keys())


def _term_pattern(term: str) -> re.Pattern:
    """Word-boundary pattern that tolerates '.' '+' '#' '/' inside a skill name."""
    escaped = re.escape(term)
    # \b does not work well next to symbols (e.g. "c++", "c#", ".net"), so we
    # use explicit lookarounds.
    return re.compile(rf"(?<![a-z0-9]){escaped}(?![a-z0-9])", re.IGNORECASE)


_PATTERNS: list[tuple[re.Pattern, str]] = [
    (_term_pattern(term), canonical)
    for term, canonical in sorted(_CANONICAL_LOOKUP.items(), key=lambda kv: -len(kv[0]))
]


def extract_skills(text: str) -> dict[str, list[str]]:
    """Return {category: [skills found]} for the given text."""
    found: set[str] = set()
    for pattern, canonical in _PATTERNS:
        if pattern.search(text):
            found.add(canonical)

    grouped: dict[str, list[str]] = {}
    for skill in sorted(found):
        grouped.setdefault(SKILL_CATEGORY.get(skill, "Other"), []).append(skill)
    return grouped


# Skills that are implied by (but do not literally name) another skill.
IMPLIES: dict[str, list[str]] = {
    "PostgreSQL": ["SQL"],
    "MySQL": ["SQL"],
    "SQLite": ["SQL"],
    "Scikit-learn": ["Machine Learning"],
    "TensorFlow": ["Machine Learning", "Deep Learning"],
    "PyTorch": ["Machine Learning", "Deep Learning"],
    "Keras": ["Machine Learning", "Deep Learning"],
    "Transformers": ["Machine Learning", "NLP"],
    "Hugging Face": ["Machine Learning", "NLP"],
    "LangChain": ["LLM"],
    "spaCy": ["NLP"],
    "NLTK": ["NLP"],
    "Express.js": ["Node.js"],
    "React": ["JavaScript"],
    "Next.js": ["React", "JavaScript"],
    "Vue.js": ["JavaScript"],
    "Angular": ["JavaScript", "TypeScript"],
    "Redux": ["React"],
    "TypeScript": ["JavaScript"],
    "Tailwind CSS": ["CSS"],
    "Bootstrap": ["CSS"],
    "Sass": ["CSS"],
    "FastAPI": ["Python"],
    "Flask": ["Python"],
    "Django": ["Python"],
    "Spring Boot": ["Java"],
    "Prisma": ["ORM"],
    "Sequelize": ["ORM"],
    "JWT": ["Authentication"],
    "GitHub": ["Git"],
    "GitHub Actions": ["CI/CD", "Git"],
    "Kubernetes": ["Docker"],
    "Pandas": ["Python"],
    "NumPy": ["Python"],
    "Matplotlib": ["Data Visualization"],
    "Seaborn": ["Data Visualization"],
}


def implied(found: list[str]) -> list[str]:
    """Skills that follow logically from the detected ones."""
    found_set = set(found)
    out: set[str] = set()
    changed = True
    while changed:
        changed = False
        for skill in list(found_set):
            for derived in IMPLIES.get(skill, []):
                if derived not in found_set and derived in SKILL_CATEGORY:
                    out.add(derived)
                    found_set.add(derived)
                    changed = True
    return sorted(out)


def group_skills(skills: list[str]) -> dict[str, list[str]]:
    grouped: dict[str, list[str]] = {}
    for skill in sorted(set(skills)):
        grouped.setdefault(SKILL_CATEGORY.get(skill, "Other"), []).append(skill)
    return grouped


def flatten(grouped: dict[str, list[str]]) -> list[str]:
    return sorted({s for skills in grouped.values() for s in skills})


def normalise_skill_list(skills: list[str]) -> list[str]:
    """Normalise a user supplied list (job posting skills) to canonical names."""
    out: list[str] = []
    for raw in skills:
        key = str(raw).strip().lower()
        out.append(_CANONICAL_LOOKUP.get(key, str(raw).strip().title()))
    return sorted(set(out))
