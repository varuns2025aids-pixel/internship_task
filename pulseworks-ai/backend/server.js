import "dotenv/config";
import { createServer } from "node:http";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { attachRealtime } from "./lib/realtime.js";

const port = Number(process.env.PORT || process.env.API_PORT || 4000);
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
const jwtSecret = process.env.JWT_SECRET;

if (!mongoUri) {
  throw new Error("MONGODB_URI or MONGO_URI must be set before starting the API");
}
if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be set to at least 32 characters before starting the API");
}
const defaultOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://internship-task-five-phi.vercel.app",
];
const configuredOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins = [...new Set([...defaultOrigins, ...configuredOrigins])];

await mongoose.connect(mongoUri);
const app = createApp({ allowedOrigins, jwtSecret });
const server = createServer(app);
const io = new Server(server, {
  path: "/api/socket.io",
  cors: {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST"],
  },
  allowRequest(request, callback) {
    const origin = request.headers.origin;
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback("Origin not allowed by CORS", false);
  },
});
app.set("io", io);
attachRealtime(io, jwtSecret);

server.listen(port, () => {
  console.log(`PulseWorks API listening on port ${port}`);
});

async function shutdown() {
  io.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
