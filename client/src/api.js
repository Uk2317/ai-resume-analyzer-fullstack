import axios from "axios";

/**
 * API base URL.
 *
 *  - Local dev: empty -> "/api", which Vite proxies to http://127.0.0.1:4000
 *  - Deployed:  set VITE_API_BASE_URL to the public API origin, e.g.
 *               VITE_API_BASE_URL=https://resumeiq-api.onrender.com
 *               -> becomes https://resumeiq-api.onrender.com/api
 */
const configuredBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/$/, "");
export const API_BASE_URL = configuredBase ? `${configuredBase}/api` : "/api";

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 90_000 });

const TOKEN_KEY = "resumeiq_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) tokenStore.clear();
    const message =
      error.response?.data?.error ||
      error.response?.data?.detail ||
      error.message ||
      "Something went wrong";
    return Promise.reject(new Error(message));
  }
);

export const endpoints = {
  login: (body) => api.post("/auth/login", body),
  register: (body) => api.post("/auth/register", body),
  me: () => api.get("/auth/me"),
  jobs: (search = "") => api.get("/jobs", { params: search ? { search } : {} }),
  createJob: (body) => api.post("/jobs", body),
  deleteJob: (id) => api.delete(`/jobs/${id}`),
  resumes: () => api.get("/resumes"),
  resume: (id) => api.get(`/resumes/${id}`),
  deleteResume: (id) => api.delete(`/resumes/${id}`),
  uploadResume: (formData, onProgress) =>
    api.post("/resumes", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100));
      },
    }),
  analyzeText: (body) => api.post("/resumes/analyze-text", body),
  rematch: (id, jobId) => api.post(`/resumes/${id}/match`, jobId ? { job_id: jobId } : {}),
  overview: () => api.get("/analytics/overview"),
  health: () => api.get("/analytics/health"),
};
