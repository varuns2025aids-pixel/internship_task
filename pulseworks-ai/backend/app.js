import cors from "cors";
import express from "express";
import helmet from "helmet";
import tasksRouter from "./routes/tasks.js";
import usersRouter from "./routes/users.js";
import { AppError, errorHandler, notFoundHandler } from "./middleware/errors.js";

export function createApp({ allowedOrigins = ["http://localhost:5173"] } = {}) {
  const app = express();
  const origins = new Set(allowedOrigins);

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
    })
  );
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/tasks", tasksRouter);
  app.use("/api/users", usersRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
