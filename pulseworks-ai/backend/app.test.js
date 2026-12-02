import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "./app.js";
import { taskCreateSchema, userCreateSchema } from "./schemas.js";

const app = createApp({ allowedOrigins: ["https://pulseworks.example"] });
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

test("CORS rejects origins outside the configured allowlist", async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: "https://untrusted.example" },
  });
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "Origin not allowed by CORS" });
});

test("invalid task requests return sanitized validation errors", async () => {
  const response = await fetch(`${baseUrl}/api/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "x", dueDate: "2026-02-31" }),
  });
  assert.equal(response.status, 400);
});

test("task attachments reject non-image files", async () => {
  const body = new FormData();
  body.append("attachment", new Blob(["not an image"], { type: "text/plain" }), "notes.txt");
  const response = await fetch(`${baseUrl}/api/tasks`, { method: "POST", body });
  assert.equal(response.status, 400);
});

test("task attachments reject image MIME types with invalid image data", async () => {
  const body = new FormData();
  body.append("attachment", new Blob(["not an image"], { type: "image/png" }), "fake.png");
  const response = await fetch(`${baseUrl}/api/tasks`, { method: "POST", body });
  assert.equal(response.status, 400);
});

test("task attachments reject files larger than 5 MB", async () => {
  const body = new FormData();
  body.append(
    "attachment",
    new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: "image/png" }),
    "large.png"
  );
  const response = await fetch(`${baseUrl}/api/tasks`, { method: "POST", body });
  assert.equal(response.status, 413);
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
    assignee: "",
    dueDate: tomorrow,
    tags: ["urgent-1"],
    userId: null,
  });
});
