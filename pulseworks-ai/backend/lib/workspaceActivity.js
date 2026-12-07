import Activity from "../models/Activity.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";

function activityPayload(activity) {
  return {
    id: activity.id || activity._id.toString(),
    type: activity.type,
    actorName: activity.actorName,
    message: activity.message,
    createdAt: activity.createdAt,
  };
}

export function notificationPayload(notification) {
  return {
    id: notification.id || notification._id.toString(),
    type: notification.type,
    message: notification.message,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  };
}

export async function publishWorkspaceActivity(req, { type, actor, message, notificationMessage }) {
  const activity = await Activity.create({
    type,
    actor: actor._id,
    actorName: actor.name,
    message,
  });

  const recipients = await User.find({ _id: { $ne: actor._id } }).select("_id");
  const typePrefix = type.startsWith("chat.") ? "chat" : "task";
  const notifications = recipients.length
    ? await Notification.insertMany(recipients.map((recipient) => ({
      recipient: recipient._id,
      activity: activity._id,
      type: typePrefix,
      message: notificationMessage,
    })))
    : [];

  const io = req.app.get("io");
  if (io) {
    io.to("workspace").emit("activity:new", activityPayload(activity));
    for (const notification of notifications) {
      io.to(`user:${notification.recipient}`).emit("notification:new", notificationPayload(notification));
    }
  }

  return activityPayload(activity);
}
