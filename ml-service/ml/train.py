"""
Role classifier: TF-IDF + Logistic Regression.

The training set is generated from the curated role profiles in
data/job_profiles.json — every role is described by its core skills, so we can
sample thousands of realistic skill combinations with different densities,
seniority wording and noise skills. Training data is fully synthetic and
deterministic (seeded): the model is only as good as the role profiles behind
it, and those profiles live in one editable JSON file.
"""

from __future__ import annotations

import json
import random
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import Pipeline

ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = ROOT / "data" / "job_profiles.json"
MODEL_FILE = ROOT / "models" / "role_classifier.joblib"

TEMPLATES = [
    "{skills}. Built production features and shipped weekly releases.",
    "Skills: {skills}. Experience designing and deploying scalable applications.",
    "Technologies used: {skills}. Worked in an agile team of {team} engineers.",
    "{skills}. Delivered {n} projects with measurable business impact.",
    "Proficient in {skills}. Strong {years} years of hands-on development experience.",
    "Worked with {skills} to build end to end product features and APIs.",
]


def load_profiles() -> list[dict]:
    with DATA_FILE.open(encoding="utf-8") as handle:
        return json.load(handle)["roles"]


def build_dataset(samples_per_role: int = 320, seed: int = 42) -> tuple[list[str], list[str]]:
    rng = random.Random(seed)
    profiles = load_profiles()
    all_skills = sorted({s for p in profiles for s in p["core_skills"]})
    other_skills = [s for p in profiles for s in p["core_skills"]]

    texts: list[str] = []
    labels: list[str] = []

    for profile in profiles:
        core = profile["core_skills"]
        for _ in range(samples_per_role):
            keep = rng.uniform(0.45, 1.0)
            chosen = [s for s in core if rng.random() < keep]
            if not chosen:
                chosen = rng.sample(core, k=min(2, len(core)))

            # add 0-3 noise skills belonging to other roles
            noise_pool = [s for s in other_skills if s not in core] or all_skills
            for noise in rng.sample(noise_pool, k=rng.randint(0, 3)):
                if rng.random() < 0.5:
                    chosen.append(noise)

            rng.shuffle(chosen)
            text = rng.choice(TEMPLATES).format(
                skills=", ".join(chosen),
                team=rng.choice([3, 5, 8, 12]),
                n=rng.choice([2, 3, 5, 7]),
                years=rng.choice([0, 1, 2, 3, 4]),
            )
            texts.append(text)
            labels.append(profile["title"])

    return texts, labels


def train(samples_per_role: int = 320, seed: int = 42, verbose: bool = True) -> dict:
    texts, labels = build_dataset(samples_per_role=samples_per_role, seed=seed)

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True, min_df=2)),
        ("clf", LogisticRegression(max_iter=2000, C=6.0, n_jobs=None)),
    ])

    scores = cross_val_score(pipeline, texts, labels, cv=4)
    pipeline.fit(texts, labels)

    MODEL_FILE.parent.mkdir(parents=True, exist_ok=True)
    import joblib

    joblib.dump({"pipeline": pipeline, "labels": sorted(set(labels))}, MODEL_FILE)

    metrics = {
        "samples": len(texts),
        "classes": sorted(set(labels)),
        "cv_accuracy_mean": round(float(scores.mean()), 4),
        "cv_accuracy_std": round(float(scores.std()), 4),
        "model_path": str(MODEL_FILE),
    }
    if verbose:
        print(json.dumps(metrics, indent=2))
    return metrics


if __name__ == "__main__":
    train()
