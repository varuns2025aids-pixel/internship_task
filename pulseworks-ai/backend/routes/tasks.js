import { Router } from "express";
import Task from "../models/Task.js";
import User from "../models/User.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import { uploadTaskAttachment } from "../lib/cloudinary.js";
import { publishWorkspaceActivity } from "../lib/workspaceActivity.js";
import {
  parseTaskMultipartFields,
  receiveTaskAttachment,
  validateTaskAttachment,
} from "../middleware/taskAttachment.js";
import { idParamSchema, taskCreateSchema, taskQuerySchema, taskUpdateSchema } from "../schemas.js";

const router = Router();

async function ensureUserExists(userId) {
  if (userId && !(await User.exists({ _id: userId }))) {
    throw new AppError("User not found", 404);
  }
}

function toTaskData(payload) {
  const { userId, ...fields } = payload;
  return { ...fields, ...(userId !== undefined && { user: userId }) };
}

router.get(
  "/",
  validate(taskQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === "admin"
      ? (req.validatedQuery.userId ? { user: req.validatedQuery.userId } : {})
      : { user: req.user._id };
    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    res.json({ data: tasks });
  })
);

router.post(
  "/",
  receiveTaskAttachment,
  validateTaskAttachment,
  parseTaskMultipartFields,
  validate(taskCreateSchema),
  asyncHandler(async (req, res) => {
    const ownerId = req.user.role === "admin" && req.body.userId
      ? req.body.userId
      : req.user._id;
    await ensureUserExists(ownerId);
    const attachment = req.file ? await uploadTaskAttachment(req.file) : null;
    const task = await Task.create({
      ...toTaskData({ ...req.body, userId: ownerId }),
      attachment,
    });
    await publishWorkspaceActivity(req, {
      type: "task.created",
      actor: req.user,
      message: "created a task",
      notificationMessage: `${req.user.name} created a task`,
    });
    res.status(201).json({ data: task });
  })
);

router.get(
  "/:id",
  validate(idParamSchema, "params"),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === "admin"
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
    const task = await Task.findOne(filter);
    if (!task) throw new AppError("Task not found", 404);
    res.json({ data: task });
  })
);

router.patch(
  "/:id",
  validate(idParamSchema, "params"),
  validate(taskUpdateSchema),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === "admin"
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
    if (req.user.role === "admin" && req.body.userId) {
      await ensureUserExists(req.body.userId);
    }
    const updateData = req.user.role === "admin"
      ? toTaskData(req.body)
      : toTaskData({ ...req.body, userId: undefined });
    const task = await Task.findOneAndUpdate(filter, updateData, {
      new: true,
      runValidators: true,
    });
    if (!task) throw new AppError("Task not found", 404);
    await publishWorkspaceActivity(req, {
      type: "task.updated",
      actor: req.user,
      message: "updated a task",
      notificationMessage: `${req.user.name} updated a task`,
    });
    res.json({ data: task });
  })
);

router.delete(
  "/:id",
  validate(idParamSchema, "params"),
  asyncHandler(async (req, res) => {
    const filter = req.user.role === "admin"
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
    const task = await Task.findOneAndDelete(filter);
    if (!task) throw new AppError("Task not found", 404);
    await publishWorkspaceActivity(req, {
      type: "task.deleted",
      actor: req.user,
      message: "deleted a task",
      notificationMessage: `${req.user.name} deleted a task`,
    });
    res.status(204).end();
  })
);

export default router;
