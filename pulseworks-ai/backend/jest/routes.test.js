import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from "@jest/globals";
import bcrypt from "bcryptjs";
import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { createApp } from "../app.js";
import Activity from "../models/Activity.js";
import Notification from "../models/Notification.js";
import Task from "../models/Task.js";
import User from "../models/User.js";

const jwtSecret = "jest-only-jwt-secret-with-enough-entropy";
const app = createApp({ allowedOrigins: [], jwtSecret });
let server;
let baseUrl;

function makeUser({ role = "member", name = "Test User", email = "test@example.com" } = {}) {
  const _id = new mongoose.Types.ObjectId();
  return {
    _id,
    id: _id.toString(),
    name,
    email,
    role,
    toJSON() {
      return { id: this.id, name: this.name, email: this.email, role: this.role };
    },
  };
}

function makeRecord(fields) {
  return {
    ...fields,
    id: fields._id.toString(),
    toJSON() {
      const { _id, ...safeFields } = this;
      return { ...safeFields, id: _id.toString() };
    },
  };
}

function sessionCookie(user) {
  const token = jwt.sign({}, jwtSecret, {
    subject: user.id,
    issuer: "pulseworks",
  });
  return `pulseworks_session=${token}`;
}

function mockUserLookup(resolveUser) {
  return jest.spyOn(User, "findById").mockImplementation((id) => {
    const user = resolveUser(id.toString());
    const query = Promise.resolve(user);
    query.select = async () => user;
    return query;
  });
}

beforeAll(async () => {
  server = createServer(app);
  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("authentication routes", () => {
  test("registration hashes the password, ignores supplied roles, and issues a session cookie", async () => {
    const user = makeUser({ name: "New Member", email: "new@example.com" });
    const createUser = jest.spyOn(User, "create").mockResolvedValue(user);
    const response = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: user.name,
        email: user.email,
        password: "a-secure-password-for-tests",
        role: "admin",
      }),
    });

    expect(response.status).toBe(201);
    expect((await response.json()).data).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: "member",
    });
    const [createData] = createUser.mock.calls[0];
    expect(createData.role).toBe("member");
    expect(createData.passwordHash).not.toBe("a-secure-password-for-tests");
    await expect(bcrypt.compare("a-secure-password-for-tests", createData.passwordHash)).resolves.toBe(true);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(response.headers.get("set-cookie")).toMatch(/pulseworks_session=/);
  });

  test("login verifies credentials, /me returns the session user, and logout clears the cookie", async () => {
    const user = makeUser({ email: "login@example.com" });
    const passwordHash = await bcrypt.hash("valid-password-for-login", 4);
    const findUser = jest.spyOn(User, "findOne").mockReturnValue({
      select: async () => ({ ...user, passwordHash }),
    });
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: "valid-password-for-login" }),
    });

    expect(login.status).toBe(200);
    expect(findUser).toHaveBeenCalledWith({ email: user.email });
    const cookie = login.headers.get("set-cookie").split(";")[0];
    expect(cookie).toMatch(/^pulseworks_session=/);

    mockUserLookup((id) => (id === user.id ? user : null));
    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie },
    });
    expect(me.status).toBe(200);
    expect((await me.json()).data).toEqual({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: "POST" });
    expect(logout.status).toBe(204);
    expect(logout.headers.get("set-cookie")).toMatch(/pulseworks_session=;/);
    expect(new Date(logout.headers.get("set-cookie").match(/Expires=([^;]+)/i)[1]).getTime()).toBe(0);
  });

  test("login returns the same unauthorized response for an incorrect password", async () => {
    const user = makeUser();
    const passwordHash = await bcrypt.hash("the-correct-password", 4);
    jest.spyOn(User, "findOne").mockReturnValue({
      select: async () => ({ ...user, passwordHash }),
    });

    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: "incorrect-password" }),
    });

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Invalid email or password" });
  });
});

describe("task CRUD routes", () => {
  test("members can create, list, read, update, and delete only their own tasks", async () => {
    const member = makeUser();
    const taskId = new mongoose.Types.ObjectId();
    const otherUserId = new mongoose.Types.ObjectId();
    const task = makeRecord({
      _id: taskId,
      title: "Review sprint",
      description: "",
      priority: "medium",
      status: "pending",
      assignee: "",
      dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      tags: [],
      user: member._id,
    });
    const updatedTask = makeRecord({ ...task, title: "Updated sprint" });

    mockUserLookup((id) => (id === member.id ? member : null));
    const createTask = jest.spyOn(Task, "create").mockResolvedValue(task);
    const listTasks = jest.spyOn(Task, "find").mockReturnValue({
      sort: async () => [task],
    });
    const findTask = jest.spyOn(Task, "findOne")
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(task);
    const updateTask = jest.spyOn(Task, "findOneAndUpdate").mockResolvedValue(updatedTask);
    const deleteTask = jest.spyOn(Task, "findOneAndDelete").mockResolvedValue(updatedTask);
    jest.spyOn(User, "exists").mockResolvedValue(true);
    jest.spyOn(Activity, "create").mockResolvedValue({ _id: new mongoose.Types.ObjectId() });
    jest.spyOn(User, "find").mockReturnValue({ select: async () => [] });
    jest.spyOn(Notification, "insertMany");
    const headers = {
      "Content-Type": "application/json",
      Cookie: sessionCookie(member),
    };
    const dueDate = task.dueDate;

    const created = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "Review sprint",
        dueDate,
        userId: otherUserId.toString(),
        user: otherUserId.toString(),
      }),
    });
    expect(created.status).toBe(201);
    expect(createTask.mock.calls[0][0].user).toEqual(member._id);
    expect(createTask.mock.calls[0][0]).not.toHaveProperty("userId");

    const listed = await fetch(`${baseUrl}/api/tasks`, { headers });
    expect(listed.status).toBe(200);
    expect((await listed.json()).data).toHaveLength(1);
    expect(listTasks).toHaveBeenCalledWith({ user: member._id });

    const hiddenTask = await fetch(`${baseUrl}/api/tasks/${taskId}`, { headers });
    expect(hiddenTask.status).toBe(404);
    const foundTask = await fetch(`${baseUrl}/api/tasks/${taskId}`, { headers });
    expect(foundTask.status).toBe(200);
    expect(findTask).toHaveBeenNthCalledWith(1, { _id: taskId.toString(), user: member._id });

    const updated = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ title: "Updated sprint", userId: otherUserId.toString() }),
    });
    expect(updated.status).toBe(200);
    expect(updateTask).toHaveBeenCalledWith(
      { _id: taskId.toString(), user: member._id },
      { title: "Updated sprint" },
      { new: true, runValidators: true }
    );

    const deleted = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
      method: "DELETE",
      headers,
    });
    expect(deleted.status).toBe(204);
    expect(deleteTask).toHaveBeenCalledWith({ _id: taskId.toString(), user: member._id });
    expect(Notification.insertMany).not.toHaveBeenCalled();
  });
});

describe("admin user CRUD routes", () => {
  test("admins can list, create, read, update, and delete member accounts", async () => {
    const admin = makeUser({ role: "admin", email: "admin@example.com" });
    const member = makeUser({ name: "Managed Member", email: "managed@example.com" });
    const updatedMember = { ...member, name: "Updated Member" };

    mockUserLookup((id) => {
      if (id === admin.id) return admin;
      if (id === member.id) return member;
      return null;
    });
    const listUsers = jest.spyOn(User, "find").mockReturnValue({
      sort: async () => [admin, member],
    });
    const createUser = jest.spyOn(User, "create").mockImplementation(async (data) => ({
      ...member,
      ...data,
      toJSON: () => ({
        id: member.id,
        name: data.name,
        email: data.email,
        role: data.role,
      }),
    }));
    const readUser = jest.spyOn(User, "findById");
    const updateUser = jest.spyOn(User, "findByIdAndUpdate").mockResolvedValue(updatedMember);
    const deleteUser = jest.spyOn(User, "findByIdAndDelete").mockResolvedValue(member);
    const headers = {
      "Content-Type": "application/json",
      Cookie: sessionCookie(admin),
    };

    const listed = await fetch(`${baseUrl}/api/users`, { headers });
    expect(listed.status).toBe(200);
    expect((await listed.json()).data).toHaveLength(2);
    expect(listUsers).toHaveBeenCalled();

    const created = await fetch(`${baseUrl}/api/users`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: member.name,
        email: member.email,
        password: "new-member-password-123",
        isAdmin: true,
      }),
    });
    expect(created.status).toBe(201);
    const [createData] = createUser.mock.calls[0];
    expect(createData.role).toBe("member");
    expect(createData.passwordHash).not.toBe("new-member-password-123");
    await expect(bcrypt.compare("new-member-password-123", createData.passwordHash)).resolves.toBe(true);

    const read = await fetch(`${baseUrl}/api/users/${member.id}`, { headers });
    expect(read.status).toBe(200);
    expect(readUser).toHaveBeenCalledWith(member.id);

    const updated = await fetch(`${baseUrl}/api/users/${member.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ name: "Updated Member" }),
    });
    expect(updated.status).toBe(200);
    expect(updateUser).toHaveBeenCalledWith(
      member.id,
      { name: "Updated Member" },
      { new: true, runValidators: true }
    );

    const deleted = await fetch(`${baseUrl}/api/users/${member.id}`, {
      method: "DELETE",
      headers,
    });
    expect(deleted.status).toBe(204);
    expect(deleteUser).toHaveBeenCalledWith(member.id);
  });
});
