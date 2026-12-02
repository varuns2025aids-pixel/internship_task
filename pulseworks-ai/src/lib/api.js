const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

async function request(path, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(result?.error || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

export const taskApi = {
  async list() {
    const result = await request("/tasks");
    return result.data;
  },
  async create(task) {
    const { attachment, ...fields } = task;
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
};
