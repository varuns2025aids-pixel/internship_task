import { Router } from "express";
import Activity from "../models/Activity.js";
import ChatMessage from "../models/ChatMessage.js";
import Notification from "../models/Notification.js";
import { asyncHandler, AppError } from "../middleware/errors.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema, chatMessageSchema } from "../schemas.js";
import { notificationPayload, publishWorkspaceActivity } from "../lib/workspaceActivity.js";

export const activityRouter = Router();
export const chatRouter = Router();
export const notificationsRouter = Router();

activityRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const activities = await Activity.find().sort({ createdAt: -1 }).limit(50);
    res.json({
      data: activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        actorName: activity.actorName,
        message: activity.message,
        createdAt: activity.createdAt,
      })),
    });
  })
);

chatRouter.get(
  "/messages",
  asyncHandler(async (_req, res) => {
    const messages = await ChatMessage.find().sort({ createdAt: -1 }).limit(50);
    res.json({
      data: messages.reverse().map((message) => ({
        id: message.id,
        senderId: message.sender.toString(),
        senderName: message.senderName,
        body: message.body,
        createdAt: message.createdAt,
      })),
    });
  })
);

chatRouter.post(
  "/messages",
  createRateLimiter({ limit: 30, windowMs: 60_000 }),
  validate(chatMessageSchema),
  asyncHandler(async (req, res) => {
    const message = await ChatMessage.create({
      sender: req.user._id,
      senderName: req.user.name,
      body: req.body.body,
    });
    const payload = {
      id: message.id,
      senderId: req.user.id,
      senderName: message.senderName,
      body: message.body,
      createdAt: message.createdAt,
    };

    await publishWorkspaceActivity(req, {
      type: "chat.message",
      actor: req.user,
      message: "sent a message in workspace chat",
      notificationMessage: `${req.user.name} sent a new chat message`,
    });
    req.app.get("io")?.to("workspace").emit("chat:message", payload);
    res.status(201).json({ data: payload });
  })
);

notificationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ recipient: req.user._id, readAt: null }),
    ]);
    res.json({
      data: notifications.map(notificationPayload),
      unreadCount,
    });
  })
);

notificationsRouter.patch(
  "/read-all",
  asyncHandler(async (req, res) => {
    const result = await Notification.updateMany(
      { recipient: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    req.app.get("io")?.to(`user:${req.user.id}`).emit("notification:read-all");
    res.json({ data: { updatedCount: result.modifiedCount } });
  })
);

notificationsRouter.patch(
  "/:id/read",
  validate(idParamSchema, "params"),
  asyncHandler(async (req, res) => {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) throw new AppError("Notification not found", 404);
    const payload = notificationPayload(notification);
    req.app.get("io")?.to(`user:${req.user.id}`).emit("notification:read", { id: payload.id });
    res.json({ data: payload });
  })
);
