import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server as SocketServer } from "socket.io";
import { io as createSocketClient } from "socket.io-client";
import { createApp } from "./app.js";
import { attachRealtime } from "./lib/realtime.js";
import { setSessionCookie } from "./middleware/auth.js";
import Task from "./models/Task.js";
import User from "./models/User.js";
import Activity from "./models/Activity.js";
import ChatMessage from "./models/ChatMessage.js";
import Notification from "./models/Notification.js";
import { summarizeTask } from "./lib/ai.js";
import { authRegisterSchema, chatMessageSchema, taskCreateSchema, taskSummarySchema, userCreateSchema } from "./schemas.js";

const jwtSecret = "test-only-jwt-secret-that-is-long-enough";
const app = createApp({
  allowedOrigins: ["https://pulseworks.example"],
  jwtSecret,
  summaryGenerator: async ({ title }) => `Summary of: ${title}`,
});
let server;
let io;
let baseUrl;

before(async () => {
  server = createServer(app);
  io = new SocketServer(server, {
    cors: { origin: ["https://pulseworks.example"], credentials: true },
  });
  app.set("io", io);
  attachRealtime(io, jwtSecret);
  await new Promise((resolve) => {
    server.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve) => io.close(resolve));
});

test("health responses include Helmet security headers", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://pulseworks.example" },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("access-control-allow-origin"), "https://pulseworks.example");
});

test("CORS allows credentialed requests only from configured origins", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://pulseworks.example" },
  });
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
});

test("CORS rejects origins outside the configured allowlist", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://untrusted.example" },
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Origin not allowed by CORS" });
});

test("unauthenticated task requests are rejected before validation", async () => {
  const response = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "x", dueDate: "2026-02-31" }),
  });
  assert.equal(response.status, 401);
});

test("task and user APIs require an authenticated session", async () => {
  const taskResponse = await fetch(`${baseUrl}/api/tasks`);
  const userResponse = await fetch(`${baseUrl}/api/users`);
  const activityResponse = await fetch(`${baseUrl}/api/activity`);
  const chatResponse = await fetch(`${baseUrl}/api/chat/messages`);
  const notificationResponse = await fetch(`${baseUrl}/api/notifications`);
  assert.equal(taskResponse.status, 401);
  assert.equal(userResponse.status, 401);
  assert.equal(activityResponse.status, 401);
  assert.equal(chatResponse.status, 401);
  assert.equal(notificationResponse.status, 401);
});

test("Socket.IO rejects unauthenticated clients and accepts the session cookie", async () => {
  const unauthenticated = createSocketClient(baseUrl, {
    transports: ["websocket"],
    reconnection: false,
  });
  const connectionError = await new Promise((resolve) => {
    unauthenticated.once("connect_error", resolve);
  });
  assert.equal(connectionError.message, "Authentication required");
  unauthenticated.disconnect();

  const originalFindById = User.findById;
  const memberId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, id: memberId.toString(), name: "Team Member", role: "member" };
  User.findById = () => ({ select: async () => member });
  const token = jwt.sign({}, jwtSecret, { subject: member.id, issuer: "pulseworks" });
  const authenticated = createSocketClient(baseUrl, {
    extraHeaders: { Cookie: `pulseworks_session=${token}` },
    transports: ["websocket"],
    reconnection: false,
  });
  try {
    await new Promise((resolve, reject) => {
      authenticated.once("connect", resolve);
      authenticated.once("connect_error", reject);
    });
    const workspaceSockets = await io.in("workspace").fetchSockets();
    assert.ok(workspaceSockets.some((socket) => socket.id === authenticated.id));
  } finally {
    authenticated.disconnect();
    User.findById = originalFindById;
  }
});

test("authenticated chat persists messages and broadcasts workspace activity and recipient notifications", async () => {
  const originals = {
    findById: User.findById,
    find: User.find,
    createMessage: ChatMessage.create,
    createActivity: Activity.create,
    insertNotifications: Notification.insertMany,
  };
  const senderId = new mongoose.Types.ObjectId();
  const recipientId = new mongoose.Types.ObjectId();
  const users = new Map([
    [senderId.toString(), { _id: senderId, id: senderId.toString(), name: "Sender", role: "member" }],
    [recipientId.toString(), { _id: recipientId, id: recipientId.toString(), name: "Recipient", role: "member" }],
  ]);
  const senderToken = jwt.sign({}, jwtSecret, { subject: senderId.toString(), issuer: "pulseworks" });
  const recipientToken = jwt.sign({}, jwtSecret, { subject: recipientId.toString(), issuer: "pulseworks" });
  let insertedNotifications;
  User.findById = (id) => ({ select: async () => users.get(id.toString()) });
  User.find = () => ({ select: async () => [{ _id: recipientId }] });
  ChatMessage.create = async (data) => ({
    ...data,
    id: new mongoose.Types.ObjectId().toString(),
    createdAt: new Date().toISOString(),
  });
  Activity.create = async (data) => ({
    ...data,
    _id: new mongoose.Types.ObjectId(),
    createdAt: new Date().toISOString(),
  });
  Notification.insertMany = async (items) => {
    insertedNotifications = items;
    return items.map((item) => ({
      ...item,
      id: new mongoose.Types.ObjectId().toString(),
      _id: new mongoose.Types.ObjectId(),
      readAt: null,
      createdAt: new Date().toISOString(),
    }));
  };

  const connect = (token) => new Promise((resolve, reject) => {
    const client = createSocketClient(baseUrl, {
      extraHeaders: { Cookie: `pulseworks_session=${token}` },
      transports: ["websocket"],
      reconnection: false,
    });
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
  let senderSocket;
  let recipientSocket;
  try {
    [senderSocket, recipientSocket] = await Promise.all([connect(senderToken), connect(recipientToken)]);
    const activityReceived = new Promise((resolve) => recipientSocket.once("activity:new", resolve));
    const messageReceived = new Promise((resolve) => recipientSocket.once("chat:message", resolve));
    const notificationReceived = new Promise((resolve) => recipientSocket.once("notification:new", resolve));
    const response = await fetch(`${baseUrl}/api/chat/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pulseworks_session=${senderToken}`,
      },
      body: JSON.stringify({ body: "  Hello workspace  " }),
    });

    assert.equal(response.status, 201);
    const { data } = await response.json();
    assert.equal(data.body, "Hello workspace");
    assert.equal(data.senderName, "Sender");
    assert.deepEqual(insertedNotifications.map((item) => item.recipient), [recipientId]);
    assert.equal((await messageReceived).body, "Hello workspace");
    assert.equal((await activityReceived).type, "chat.message");
    assert.equal((await notificationReceived).type, "chat");
  } finally {
    senderSocket?.disconnect();
    recipientSocket?.disconnect();
    User.findById = originals.findById;
    User.find = originals.find;
    ChatMessage.create = originals.createMessage;
    Activity.create = originals.createActivity;
    Notification.insertMany = originals.insertNotifications;
  }
});

test("AI summary requests require authentication and are rate limited per user", async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/ai/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Review sprint" }),
  });
  assert.equal(unauthenticated.status, 401);

  const originalFindById = User.findById;
  const memberId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, id: memberId.toString(), role: "member" };
  User.findById = () => ({ select: async () => member });
  const token = jwt.sign({}, jwtSecret, { subject: member.id, issuer: "pulseworks" });
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await fetch(`${baseUrl}/api/ai/summarize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pulseworks_session=${token}`,
        },
        body: JSON.stringify({ title: "Review sprint" }),
      });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { data: { summary: "Summary of: Review sprint" } });
    }

    const limited = await fetch(`${baseUrl}/api/ai/summarize`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pulseworks_session=${token}`,
      },
      body: JSON.stringify({ title: "Review sprint" }),
    });
    assert.equal(limited.status, 429);
  } finally {
    User.findById = originalFindById;
  }
});

test("AI summary proxy uses server-side credentials and parses provider summaries", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.OPENAI_API_KEY;
  const originalBaseUrl = process.env.OPENAI_BASE_URL;
  const originalModel = process.env.OPENAI_MODEL;
  let capturedRequest;
  process.env.OPENAI_API_KEY = "test-api-key-not-real";
  process.env.OPENAI_BASE_URL = "https://ai-provider.example/v1/";
  process.env.OPENAI_MODEL = "test-model";
  globalThis.fetch = async (url, options) => {
    capturedRequest = { url, options };
    return new Response(JSON.stringify({
      choices: [{ message: { content: "Review sprint goals and owners." } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const summary = await summarizeTask({ title: "Review sprint" });
    assert.equal(summary, "Review sprint goals and owners.");
    assert.equal(capturedRequest.url, "https://ai-provider.example/v1/chat/completions");
    assert.equal(capturedRequest.options.headers.Authorization, "Bearer test-api-key-not-real");
    assert.equal(JSON.parse(capturedRequest.options.body).model, "test-model");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalApiKey;
    if (originalBaseUrl === undefined) delete process.env.OPENAI_BASE_URL;
    else process.env.OPENAI_BASE_URL = originalBaseUrl;
    if (originalModel === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = originalModel;
  }
});

test("member accounts cannot access admin user-management routes", async () => {
  const originalFindById = User.findById;
  const memberId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, id: memberId.toString(), role: "member" };
  User.findById = () => ({ select: async () => member });
  const token = jwt.sign({}, jwtSecret, { subject: member.id, issuer: "pulseworks" });
  try {
    const response = await fetch(`${baseUrl}/api/users`, {
      headers: { Cookie: `pulseworks_session=${token}` },
    });
    assert.equal(response.status, 403);
  } finally {
    User.findById = originalFindById;
  }
});

test("members can only list their own tasks even when requesting another user", async () => {
  const originalFindById = User.findById;
  const originalTaskFind = Task.find;
  const memberId = new mongoose.Types.ObjectId();
  const member = { _id: memberId, id: memberId.toString(), role: "member" };
  let taskFilter;
  User.findById = () => ({ select: async () => member });
  Task.find = (filter) => {
    taskFilter = filter;
    return { sort: async () => [] };
  };
  const token = jwt.sign({}, jwtSecret, { subject: member.id, issuer: "pulseworks" });
  try {
    const response = await fetch(`${baseUrl}/api/tasks?userId=${new mongoose.Types.ObjectId()}`, {
      headers: { Cookie: `pulseworks_session=${token}` },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(taskFilter, { user: memberId });
  } finally {
    User.findById = originalFindById;
    Task.find = originalTaskFind;
  }
});

test("session cookies are HttpOnly and scoped to the API", () => {
  let cookie;
  let options;
  setSessionCookie(
    { cookie: (name, value, cookieOptions) => { cookie = { name, value }; options = cookieOptions; } },
    { id: "507f1f77bcf86cd799439011" },
    jwtSecret,
    false
  );
  assert.equal(cookie.name, "pulseworks_session");
  assert.equal(options.httpOnly, true);
  assert.equal(options.sameSite, "lax");
  assert.equal(options.path, "/api");
  assert.equal(jwt.verify(cookie.value, jwtSecret, { issuer: "pulseworks" }).sub, "507f1f77bcf86cd799439011");
});

test("invalid registration requests are rejected before creating a user", async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Alex Doe", email: "alex@example.com", password: "short" }),
  });
  assert.equal(response.status, 400);
});

test("login rejects accounts without password hashes", async () => {
  const originalFindOne = User.findOne;
  User.findOne = () => ({ select: async () => ({ passwordHash: undefined }) });
  try {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "member@example.com", password: "a-valid-password" }),
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "Invalid email or password" });
  } finally {
    User.findOne = originalFindOne;
  }
});

test("registration never accepts a caller-selected role", () => {
  const registration = authRegisterSchema.parse({
    name: "Alex Doe",
    email: "ALEX@example.com",
    password: "a-very-long-password",
    role: "admin",
  });
  assert.deepEqual(registration, {
    name: "Alex Doe",
    email: "alex@example.com",
    password: "a-very-long-password",
  });
});

test("registration hashes passwords and always creates members", async () => {
  const originalCreate = User.create;
  const createdUsers = [];
  User.create = async (data) => {
    createdUsers.push(data);
    return {
      id: new mongoose.Types.ObjectId().toString(),
      toJSON: () => ({ name: data.name, email: data.email, role: data.role }),
    };
  };
  try {
    const memberResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Member One",
        email: "member@example.com",
        password: "a-secure-member-password",
        role: "admin",
      }),
    });
    assert.equal(memberResponse.status, 201);
    assert.equal((await memberResponse.json()).data.role, "member");
    assert.match(memberResponse.headers.get("set-cookie"), /HttpOnly/i);
    assert.equal(await bcrypt.compare("a-secure-member-password", createdUsers[0].passwordHash), true);

    const roleInjectionResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Admin One",
        email: "admin@example.com",
        password: "a-secure-admin-password",
        role: "admin",
      }),
    });
    assert.equal(roleInjectionResponse.status, 201);
    assert.equal((await roleInjectionResponse.json()).data.role, "member");
    assert.equal(createdUsers[1].role, "member");
  } finally {
    User.create = originalCreate;
  }
});

test("schemas normalize allowed fields and discard mass-assignment fields", () => {
  const user = userCreateSchema.parse({
    name: "  Alex Doe ",
    email: "  ALEX@example.com ",
    isAdmin: true,
  });
  assert.deepEqual(user, { name: "Alex Doe", email: "alex@example.com" });

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const task = taskCreateSchema.parse({
    title: "  Review sprint ",
    dueDate: tomorrow,
    tags: ["  Urgent-1 "],
    user: "attacker-controlled",
  });
  assert.deepEqual(task, {
    title: "Review sprint",
    description: "",
    priority: "medium",
    status: "pending",
    assignee: "",
    dueDate: tomorrow,
    tags: ["urgent-1"],
    userId: null,
  });
});

test("task summary and chat schemas discard unrecognized input and reject invalid messages", () => {
  assert.deepEqual(taskSummarySchema.parse({
    title: "  Review sprint ",
    status: "in-progress",
    priority: "high",
    tags: ["  Urgent-1 "],
    userId: "attacker-controlled",
  }), {
    title: "Review sprint",
    description: "",
    priority: "high",
    status: "in-progress",
    dueDate: "",
    tags: ["urgent-1"],
  });
  assert.equal(taskSummarySchema.safeParse({ title: "x".repeat(81) }).success, false);
  assert.deepEqual(chatMessageSchema.parse({ body: "  Hello team  ", extra: "discarded" }), { body: "Hello team" });
  assert.equal(chatMessageSchema.safeParse({ body: " " }).success, false);
  assert.equal(chatMessageSchema.safeParse({ body: "x".repeat(1001) }).success, false);
});

test("user and task responses expose stable ids without internal identifiers", () => {
  const userDocument = new User({
    name: "Alex Doe",
    email: "alex@example.com",
    passwordHash: "hashed-password",
    role: "member",
  });
  const user = userDocument.toJSON();
  assert.equal(user.id, userDocument._id.toString());
  assert.equal("_id" in user, false);
  assert.equal("passwordHash" in user, false);

  const taskDocument = new Task({
    title: "Review sprint",
    dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  });
  const task = taskDocument.toJSON();
  assert.equal(task.id, taskDocument._id.toString());
  assert.equal("_id" in task, false);
});
