"""
FastAPI entrypoint for the AI Resume Analyzer ML service.

Run:  uvicorn main:app --reload --port 8001
Docs: http://localhost:8001/docs
"""

from __future__ import annotations

import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ml import engine, predictor
from ml.train import train as train_model

MAX_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED = (".pdf", ".docx", ".txt", ".md")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Make sure a model exists before the first request.
    predictor.role_distribution("python react node sql")
    yield


app = FastAPI(
    title="AI Resume Analyzer — ML Service",
    description="Resume parsing, skill extraction, ATS scoring, role prediction and job matching.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TextPayload(BaseModel):
    text: str = Field(..., min_length=30)
    job: dict | None = None


class MatchPayload(BaseModel):
    resume_text: str = Field(..., min_length=30)
    job: dict


class RolePayload(BaseModel):
    text: str = Field(..., min_length=30)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ml-service", "version": app.version}


@app.get("/metrics")
def metrics():
    try:
        with open(predictor.MODEL_FILE.parent / "metrics.json", encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        return {"detail": "Model metrics not generated yet. Call POST /train."}


@app.post("/train")
def train_endpoint():
    metrics_result = train_model(verbose=False)
    predictor.reload_model()
    out = predictor.MODEL_FILE.parent / "metrics.json"
    out.write_text(json.dumps(metrics_result, indent=2), encoding="utf-8")
    return metrics_result


@app.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    job: str | None = Form(default=None),
):
    """Analyze an uploaded resume (PDF/DOCX/TXT), optionally against a job."""
    filename = file.filename or "resume"
    if not filename.lower().endswith(ALLOWED):
        raise HTTPException(400, f"Unsupported file type. Allowed: {', '.join(ALLOWED)}")

    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "File too large (max 5 MB).")
    if not data:
        raise HTTPException(400, "Empty file.")

    job_obj = None
    if job:
        try:
            job_obj = json.loads(job)
        except json.JSONDecodeError as exc:  # noqa: TRY003
            raise HTTPException(400, "`job` must be valid JSON.") from exc

    try:
        return engine.analyze_bytes(data, filename, job_obj)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(500, f"Failed to analyze resume: {exc}") from exc


@app.post("/analyze-text")
def analyze_text(payload: TextPayload):
    return engine.analyze_text(payload.text, job=payload.job)


@app.post("/match")
def match(payload: MatchPayload):
    return engine.match_only(payload.resume_text, payload.job)


@app.post("/predict-role")
def predict_role(payload: RolePayload):
    return predictor.predict_role(payload.text)


@app.get("/skills")
def skills():
    from ml.skills import SKILL_TAXONOMY

    return SKILL_TAXONOMY
