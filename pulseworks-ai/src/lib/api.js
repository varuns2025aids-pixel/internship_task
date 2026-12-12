import { API_URL } from "./service";

async function request(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    const error = new Error(result?.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  return response.json();
}

export const authApi = {
  async register(credentials) {
    const result = await request("/auth/register", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    return result.data;
  },
  async login(credentials) {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    return result.data;
  },
  async me() {
    const result = await request("/auth/me");
    return result.data;
  },
  logout() {
    return request("/auth/logout", { method: "POST" });
  },
};

export const taskApi = {
  async list() {
    const result = await request("/tasks");
    return result.data;
  },
  async create(task) {
    const { attachment, document, ...fields } = task;
    let body;
    if (attachment) {
      body = new FormData();
      for (const [key, value] of Object.entries(fields)) {
        body.append(key, key === "tags" ? JSON.stringify(value) : String(value));
      }
      body.append("attachment", attachment);
    } else {
      body = JSON.stringify(fields);
    }
    const result = await request("/tasks", { method: "POST", body });
    return result.data;
  },
  remove(id) {
    return request(`/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  update(id, task) {
    return request(`/tasks/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(task),
    }).then((result) => result.data);
  },
};

export const aiApi = {
  async summarizeTask(task) {
    const result = await request("/ai/summarize", {
      method: "POST",
      body: JSON.stringify(task),
    });
    return result.data.summary;
  },
};

export const documentApi = {
  async get(taskId) {
    const result = await request(`/documents/${encodeURIComponent(taskId)}`);
    return result.data;
  },
  async upload(taskId, file) {
    const body = new FormData();
    body.append("document", file);
    const result = await request(`/documents/${encodeURIComponent(taskId)}`, { method: "POST", body });
    return result.data;
  },
  async ask(taskId, question) {
    const result = await request(`/documents/${encodeURIComponent(taskId)}/ask`, { method: "POST", body: JSON.stringify({ question }) });
    return result.data.answer;
  },
};

export const workspaceApi = {
  async activity() {
    const result = await request("/activity");
    return result.data;
  },
  async messages() {
    const result = await request("/chat/messages");
    return result.data;
  },
  async sendMessage(body) {
    const result = await request("/chat/messages", {
      method: "POST",
      body: JSON.stringify({ body }),
    });
    return result.data;
  },
  async notifications() {
    const result = await request("/notifications");
    return { items: result.data, unreadCount: result.unreadCount };
  },
  markNotificationRead(id) {
    return request(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
  },
  markAllNotificationsRead() {
    return request("/notifications/read-all", { method: "PATCH" });
  },
};
