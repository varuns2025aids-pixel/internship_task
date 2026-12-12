import cors from "cors";
import express from "express";
import helmet from "helmet";
import tasksRouter from "./routes/tasks.js";
import usersRouter from "./routes/users.js";
import { createAiRouter } from "./routes/ai.js";
import { createAuthRouter } from "./routes/auth.js";
import { activityRouter, chatRouter, notificationsRouter } from "./routes/workspace.js";
import documentsRouter from "./routes/documents.js";
import { createAuthMiddleware, requireRole } from "./middleware/auth.js";
import { AppError, errorHandler, notFoundHandler } from "./middleware/errors.js";

export function createApp({
  allowedOrigins = ["http://localhost:5173"],
  jwtSecret = process.env.JWT_SECRET,
  cookieSecure = process.env.NODE_ENV === "production",
  summaryGenerator,
} = {}) {
  const app = express();
  const origins = new Set(allowedOrigins);
  const authenticate = createAuthMiddleware(jwtSecret);

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origins.has(origin)) return callback(null, true);
        return callback(new AppError("Origin not allowed by CORS", 403));
      },
      methods: ["GET", "POST", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type"],
      credentials: true,
    })
  );
  app.use(express.json({ limit: "20kb" }));

  app.get("/", (_req, res) => res.json({ status: "ok", service: "PulseWorks API" }));
  app.get("/api", (_req, res) => res.json({ status: "ok", service: "PulseWorks API" }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRouter({ jwtSecret, cookieSecure }));
  app.use("/api/ai", authenticate, createAiRouter({ summaryGenerator }));
  app.use("/api/activity", authenticate, activityRouter);
  app.use("/api/chat", authenticate, chatRouter);
  app.use("/api/notifications", authenticate, notificationsRouter);
  app.use("/api/tasks", authenticate, tasksRouter);
  app.use("/api/documents", authenticate, documentsRouter);
  app.use("/api/users", authenticate, requireRole("admin"), usersRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
