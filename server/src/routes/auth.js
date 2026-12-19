import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { q } from "../db.js";
import { requireAuth, signToken } from "../middleware/auth.js";

const router = Router();

const credentials = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const registration = credentials.extend({
  name: z.string().min(2, "Name is required"),
  role: z.enum(["candidate", "recruiter"]).optional(),
});

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, created_at: user.created_at };
}

router.post("/register", async (req, res) => {
  const parsed = registration.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0].message });
  }
  const { name, email, password, role = "candidate" } = parsed.data;

  const existing = q.get("SELECT id FROM users WHERE email = ?", [email.toLowerCase()]);
  if (existing) return res.status(409).json({ error: "An account with this email already exists." });

  const hash = await bcrypt.hash(password, 10);
  const result = q.run(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
    [name, email.toLowerCase(), hash, role]
  );
  const user = q.get("SELECT * FROM users WHERE id = ?", [result.lastInsertRowid]);

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Email and password are required." });

  const { email, password } = parsed.data;
  const user = q.get("SELECT * FROM users WHERE email = ?", [email.toLowerCase()]);
  if (!user) return res.status(401).json({ error: "Invalid email or password." });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid email or password." });

  res.json({ token: signToken(user), user: publicUser(user) });
});

router.get("/me", requireAuth, (req, res) => {
  const user = q.get("SELECT * FROM users WHERE id = ?", [req.user.id]);
  if (!user) return res.status(404).json({ error: "User not found." });
  res.json({ user: publicUser(user) });
});

export default router;
