import axios from "axios";
import FormData from "form-data";

// Render injects a bare hostname (e.g. resumeiq-ml.onrender.com); local dev uses
// a full URL. Normalise both to a scheme + host.
const RAW_BASE = process.env.ML_SERVICE_URL || "http://127.0.0.1:8001";
const BASE_URL = /^https?:\/\//i.test(RAW_BASE) ? RAW_BASE.replace(/\/$/, "") : `https://${RAW_BASE}`;
const client = axios.create({ baseURL: BASE_URL, timeout: 60_000 });

function friendlyError(error) {
  if (error.code === "ECONNREFUSED") {
    return new Error(
      `ML service is not reachable at ${BASE_URL}. Start it with: cd ml-service && uvicorn main:app --port 8001`
    );
  }
  const detail = error.response?.data?.detail || error.message;
  return new Error(`ML service error: ${detail}`);
}

export async function analyzeResume({ buffer, filename, mimetype, job = null }) {
  const form = new FormData();
  form.append("file", buffer, { filename, contentType: mimetype });
  if (job) form.append("job", JSON.stringify(job));

  try {
    const { data } = await client.post("/analyze", form, {
      headers: form.getHeaders(),
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
    return data;
  } catch (error) {
    throw friendlyError(error);
  }
}

export async function analyzeText({ text, job = null }) {
  try {
    const { data } = await client.post("/analyze-text", { text, job });
    return data;
  } catch (error) {
    throw friendlyError(error);
  }
}

export async function matchResume({ resumeText, job }) {
  try {
    const { data } = await client.post("/match", { resume_text: resumeText, job });
    return data;
  } catch (error) {
    throw friendlyError(error);
  }
}

export async function mlHealth() {
  try {
    const { data } = await client.get("/health", { timeout: 3000 });
    return { up: true, ...data };
  } catch {
    return { up: false, service: "ml-service", url: BASE_URL };
  }
}
