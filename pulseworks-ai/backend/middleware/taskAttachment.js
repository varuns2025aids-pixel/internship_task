import multer from "multer";
import { AppError } from "./errors.js";

const maxAttachmentSize = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

function hasValidImageSignature(file) {
  const { buffer, mimetype } = file;
  if (mimetype === "image/jpeg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === "image/png") {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mimetype === "image/gif") {
    return buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a";
  }
  if (mimetype === "image/webp") {
    return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

export const receiveTaskAttachment = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxAttachmentSize, files: 1 },
  fileFilter(_req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new AppError("Attachment must be a JPEG, PNG, GIF, or WebP image", 400));
    }
    callback(null, true);
  },
}).single("attachment");

export function validateTaskAttachment(req, _res, next) {
  if (req.file && !hasValidImageSignature(req.file)) {
    return next(new AppError("Attachment must be a valid JPEG, PNG, GIF, or WebP image", 400));
  }
  next();
}

export function parseTaskMultipartFields(req, _res, next) {
  if (req.is("multipart/form-data") && typeof req.body.tags === "string") {
    try {
      req.body.tags = JSON.parse(req.body.tags);
    } catch {
      return next(new AppError("Task tags must be a JSON array", 400));
    }
  }
  next();
}
