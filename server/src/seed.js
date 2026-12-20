import bcrypt from "bcryptjs";
import { q } from "./db.js";
import { analyzeText, matchResume, mlHealth } from "./services/mlClient.js";

export const DEMO_EMAIL = "demo@resumeai.dev";
export const DEMO_PASSWORD = "Demo@123";

const JOBS = [
  {
    title: "Full Stack Developer + AI",
    company: "Northwind Technologies",
    location: "Bengaluru",
    description:
      "Build and ship end-to-end web applications using React on the frontend and Node.js/Express with SQL on the backend. " +
      "Integrate AI/ML features into products, work in an agile team, and own features from database schema to UI. " +
      "Strong JavaScript fundamentals and a portfolio of shipped projects required.",
    required_skills: ["HTML", "CSS", "JavaScript", "React", "Node.js", "Python", "SQL", "Machine Learning"],
  },
  {
    title: "Frontend Developer (React)",
    company: "Nimbus Labs",
    location: "Hyderabad",
    description:
      "Own the design system and customer facing dashboards in React and TypeScript. Must be comfortable with " +
      "responsive layouts, accessibility, state management and REST API integration. Testing with Jest required.",
    required_skills: ["HTML", "CSS", "JavaScript", "React", "TypeScript", "Redux", "REST API", "Tailwind CSS"],
  },
  {
    title: "Machine Learning Engineer",
    company: "DataForge Analytics",
    location: "Remote",
    description:
      "Train, evaluate and deploy machine learning models. Strong Python, scikit-learn, pandas and statistics. " +
      "You will productionise models behind FastAPI services, package them with Docker and monitor quality over time.",
    required_skills: ["Python", "Machine Learning", "Scikit-learn", "Pandas", "NumPy", "Statistics", "FastAPI", "Docker"],
  },
  {
    title: "Data Analyst",
    company: "Insightly",
    location: "Bengaluru",
    description:
      "Write complex SQL, build dashboards and present insights to business teams. Python and pandas for ad-hoc " +
      "analysis, strong statistics and clear communication are essential.",
    required_skills: ["SQL", "Python", "Pandas", "Data Visualization", "Statistics", "Communication"],
  },
];

const SAMPLE_RESUME = `Aarav Mehta
aarav.mehta@example.com | +91 90000 12345 | linkedin.com/in/aaravmehta | github.com/aaravmehta

Summary
Full stack developer with 2 years of experience building production web applications with React, Node.js and PostgreSQL.
Recently added AI features using Python, scikit-learn and TF-IDF based matching.

Technical Skills
JavaScript, TypeScript, React, Redux, HTML, CSS, Tailwind CSS, Node.js, Express.js, REST API, JWT,
PostgreSQL, MongoDB, Redis, Python, Pandas, scikit-learn, Docker, Git, GitHub Actions CI/CD

Experience
Software Developer, TechNova Solutions — 2024 - Present
- Built a React analytics dashboard used by 5,000 monthly users, reducing page load time by 40%
- Developed REST APIs in Node.js and Express.js with JWT authentication and input validation
- Designed a normalised PostgreSQL schema and optimised slow queries, cutting report latency by 35%
- Deployed services with Docker and GitHub Actions, reducing release time from 2 hours to 15 minutes

Full Stack Intern, ByteWorks — 2023 - 2024
- Implemented a candidate ranking service in Python with scikit-learn, improving shortlist precision by 22%
- Automated data cleaning with pandas, saving 6 hours of manual work per week

Projects
AI Resume Analyzer — React, Node.js, FastAPI, scikit-learn. TF-IDF and skill-taxonomy based resume to job matching with explainable ATS scoring.
Expense Tracker — MERN stack application with charts, budgets and monthly email reports.

Education
B.Tech in Computer Science and Engineering, 2023

Certifications
Programming Foundations, JavaScript Essentials, Node JS, React JS - Getting started, Introduction to Databases
`;

// The API and the ML service boot at the same time, and on a cold start the
// Python service can take a minute to answer. Wait for it (in the background,
// after the HTTP server is listening) so the demo resume is always seeded
// instead of silently skipped.
const ML_READY_ATTEMPTS = 30; // 30 × 10 s ≈ 5 minutes
const ML_READY_INTERVAL_MS = 10_000;

async function waitForMl() {
  for (let attempt = 1; attempt <= ML_READY_ATTEMPTS; attempt += 1) {
    if ((await mlHealth()).up) return true;
    if (attempt === 1) {
      console.log("  Seed    →  waiting for the ML service to wake up before analysing the sample resume");
    }
    await new Promise((resolve) => setTimeout(resolve, ML_READY_INTERVAL_MS));
  }
  return false;
}

export async function seed({ force = false } = {}) {
  const jobCount = q.get("SELECT COUNT(*) AS count FROM jobs").count;
  if (jobCount > 0 && !force) return false;

  // ---- demo user
  let user = q.get("SELECT * FROM users WHERE email = ?", [DEMO_EMAIL]);
  if (!user) {
    const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
    const result = q.run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Demo Recruiter", DEMO_EMAIL, hash, "recruiter"]
    );
    user = q.get("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);
  }

  // ---- jobs
  for (const job of JOBS) {
    const exists = q.get("SELECT id FROM jobs WHERE title = ? AND company = ?", [job.title, job.company]);
    if (exists) continue;
    q.run(
      "INSERT INTO jobs (title, company, location, description, required_skills, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [job.title, job.company, job.location, job.description, JSON.stringify(job.required_skills), user.id]
    );
  }

  // ---- sample resume (needs the ML service; wait for it to wake on cold starts)
  const resumeCount = q.get("SELECT COUNT(*) AS count FROM resumes WHERE user_id = ?", [user.id]).count;
  if (resumeCount === 0) {
    if (!(await waitForMl())) {
      console.log("  Seed    →  ML service never came up, sample resume skipped (it will not retry until the next restart)");
      return true;
    }

    try {
      const analysis = await analyzeText({ text: SAMPLE_RESUME });
      const result = q.run(
        `INSERT INTO resumes
           (user_id, filename, file_type, file_size, raw_text, candidate_name, email, phone,
            predicted_role, role_confidence, quality_score, skill_count, experience_years, analysis_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id,
          "aarav-mehta-resume.txt",
          "text/plain",
          SAMPLE_RESUME.length,
          SAMPLE_RESUME,
          analysis.candidate?.name,
          analysis.candidate?.email,
          analysis.candidate?.phone,
          analysis.role_prediction?.predicted_role,
          analysis.role_prediction?.confidence,
          analysis.quality?.score,
          analysis.skill_count,
          analysis.stats?.experience_years,
          JSON.stringify(analysis),
        ]
      );
      const resumeId = Number(result.lastInsertRowid);

      let matched = 0;
      for (const job of q.all("SELECT * FROM jobs ORDER BY id").map((j) => ({
        ...j,
        required_skills: JSON.parse(j.required_skills),
      }))) {
        const match = await matchResume({ resumeText: SAMPLE_RESUME, job });
        q.run(
          "INSERT OR REPLACE INTO matches (resume_id, job_id, score, verdict, result_json) VALUES (?, ?, ?, ?, ?)",
          [resumeId, job.id, match.score, match.verdict, JSON.stringify(match)]
        );
        matched += 1;
      }
      console.log(`  Seed    →  sample resume stored with ${matched} job matches`);
    } catch (error) {
      console.log(`  Seed    →  sample resume skipped (${error.message})`);
    }
  }

  return true;
}