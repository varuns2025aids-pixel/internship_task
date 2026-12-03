import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { setSessionCookie } from "./middleware/auth.js";
import Task from "./models/Task.js";
import User from "./models/User.js";
import { summarizeTask } from "./lib/ai.js";
import { authRegisterSchema, taskCreateSchema, taskSummarySchema, userCreateSchema } from "./schemas.js";

const jwtSecret = "test-only-jwt-secret-that-is-long-enough";
const app = createApp({
  allowedOrigins: ["https://pulseworks.example"],
  jwtSecret,
  summaryGenerator: async ({ title }) => `Summary of: ${title}`,
});
let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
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
  assert.equal(taskResponse.status, 401);
  assert.equal(userResponse.status, 401);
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

  test("task summary schema bounds input and drops unrecognized fields", () => {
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
