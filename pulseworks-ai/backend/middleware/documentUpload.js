import multer from "multer";
import { AppError } from "./errors.js";

const allowedTypes = new Set([
  "text/plain", "text/markdown", "text/csv", "application/json", "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const receiveDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) return callback(new AppError("Upload a PDF, DOCX, TXT, Markdown, CSV, or JSON document", 400));
    callback(null, true);
  },
}).single("document");
