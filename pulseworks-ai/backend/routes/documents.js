import { Router } from "express";
import Task from "../models/Task.js";
import Document from "../models/Document.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { receiveDocument } from "../middleware/documentUpload.js";
import { answerQuestion, indexDocument, searchDocument, splitDocument } from "../lib/documents.js";

const router = Router();

async function ownedTask(req) {
  const filter = req.user.role === "admin" ? { _id: req.params.taskId } : { _id: req.params.taskId, user: req.user._id };
  const task = await Task.findOne(filter);
  if (!task) throw new AppError("Task not found", 404);
  return task;
}

router.post("/:taskId", receiveDocument, asyncHandler(async (req, res) => {
  await ownedTask(req);
  if (!req.file) throw new AppError("A document is required", 400);
  const chunks = await splitDocument(req.file);
  const document = await Document.create({ task: req.params.taskId, user: req.user._id, filename: req.file.originalname, mimeType: req.file.mimetype, chunkCount: chunks.length });
  try {
    await indexDocument({ documentId: document.id, taskId: req.params.taskId, userId: req.user._id.toString(), chunks });
  } catch (error) {
    document.status = "failed";
    await document.save();
    throw error;
  }
  res.status(201).json({ data: document });
}));

router.get("/:taskId", asyncHandler(async (req, res) => {
  await ownedTask(req);
  res.json({ data: await Document.findOne({ task: req.params.taskId, status: "ready" }).sort({ createdAt: -1 }) });
}));

router.post("/:taskId/ask", asyncHandler(async (req, res) => {
  await ownedTask(req);
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (!question || question.length > 500) throw new AppError("Question must be between 1 and 500 characters", 400);
  const context = await searchDocument({ taskId: req.params.taskId, userId: req.user._id.toString(), question });
  if (!context.length) return res.json({ data: { answer: "I couldn't find that in the attached document." } });
  res.json({ data: { answer: await answerQuestion(question, context) } });
}));

export default router;
