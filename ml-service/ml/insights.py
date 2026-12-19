"""Actionable recommendations: skill gaps -> concrete next steps."""

from __future__ import annotations

from .skills import SKILL_CATEGORY

LEARNING_MAP: dict[str, str] = {
    "React": "Build 2 React apps: a CRUD dashboard with hooks/router and a data-fetching app with loading/error states.",
    "Node.js": "Create a Node + Express REST API with validation, error middleware and JWT auth.",
    "Express.js": "Split the API into routes/controllers/services and add request logging + centralised errors.",
    "JavaScript": "Revise closures, async/await, the event loop, array methods and DOM manipulation.",
    "TypeScript": "Add TypeScript to an existing React project: typed props, API response types, generics for hooks.",
    "SQL": "Practise joins, GROUP BY, subqueries, window functions and indexes on a real dataset.",
    "Python": "Strengthen OOP, list/dict comprehensions, file I/O, virtualenvs and FastAPI basics.",
    "Machine Learning": "Train and evaluate models with scikit-learn: train/test split, cross-validation, precision/recall.",
    "Deep Learning": "Do one ANN + one CNN project in TensorFlow or PyTorch, track loss/accuracy curves.",
    "TensorFlow": "Build a small image classifier and export it for serving.",
    "PyTorch": "Reimplement an MNIST/CIFAR classifier with a training loop you can explain line by line.",
    "Scikit-learn": "Use pipelines, GridSearchCV and feature importance — explain why a model was chosen.",
    "Pandas": "Practise groupby, merge, pivot_table, datetime handling and cleaning missing values.",
    "NumPy": "Master array slicing, broadcasting and vectorised operations.",
    "NLP": "Build a resume/FAQ text classifier with TF-IDF + Logistic Regression, then compare with spaCy embeddings.",
    "LLM": "Add an LLM feature (summarise/chat) to an existing app with streaming responses and token limits.",
    "RAG": "Build a document Q&A app: chunk -> embed -> vector search -> answer with citations.",
    "Prompt Engineering": "Write a prompt evaluation sheet: system prompt, few-shot examples, failure cases.",
    "Docker": "Dockerise the API + database with a docker-compose file and document one-command startup.",
    "Git": "Use feature branches, meaningful commit messages and pull requests — not one giant commit.",
    "Authentication": "Implement JWT access + refresh tokens with hashed passwords (bcrypt) and protected routes.",
    "MongoDB": "Model one collection with embedded vs referenced documents and justify the choice.",
    "PostgreSQL": "Design a normalised 3NF schema and add indexes for your slowest query.",
    "REST API": "Document your API with status codes, validation errors and pagination.",
    "Data Visualization": "Build a dashboard with 3 charts that answer a business question.",
    "Statistics": "Learn hypothesis testing, p-values, confidence intervals and correlation vs causation.",
    "CI/CD": "Add a GitHub Actions workflow that lints, tests and deploys on push to main.",
    "AWS": "Deploy one app on a free tier service and document the architecture.",
    "Testing": "Add unit tests for backend services and one integration test for the main API route.",
}

GENERIC_TEMPLATES = {
    "Frontend": "Build a small UI feature using {skill} inside your existing React project.",
    "Backend": "Add an endpoint or service to your API that uses {skill} end to end.",
    "Database": "Model a realistic schema with {skill} and write the queries your app needs.",
    "AI/ML": "Train a tiny model with {skill} on a public dataset and record the evaluation metrics.",
    "DevOps & Cloud": "Automate one step of your build/deploy pipeline with {skill}.",
    "Soft Skills": "Prepare a STAR story that demonstrates {skill} in a project.",
}


def roadmap(missing_skills: list[str], limit: int = 6) -> list[dict]:
    steps = []
    for skill in missing_skills[:limit]:
        category = SKILL_CATEGORY.get(skill, "Other")
        suggestion = LEARNING_MAP.get(skill)
        if not suggestion:
            template = GENERIC_TEMPLATES.get(category, "Learn the basics of {skill} and use it in a project.")
            suggestion = template.format(skill=skill)
        steps.append({
            "skill": skill,
            "category": category,
            "action": suggestion,
        })
    return steps
