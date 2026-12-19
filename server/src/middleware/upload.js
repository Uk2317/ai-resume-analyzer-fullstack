import multer from "multer";

const ALLOWED_EXT = [".pdf", ".docx", ".txt", ".md"];
const ALLOWED_MIME = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  "text/markdown",
  "application/octet-stream",
];

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    const name = (file.originalname || "").toLowerCase();
    const extOk = ALLOWED_EXT.some((ext) => name.endsWith(ext));
    if (!extOk && !ALLOWED_MIME.includes(file.mimetype)) {
      return cb(new Error(`Unsupported file type. Allowed: ${ALLOWED_EXT.join(", ")}`));
    }
    cb(null, true);
  },
});
