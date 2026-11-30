const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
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
    const result = await request("/tasks", { method: "POST", body: JSON.stringify(task) });
    return result.data;
  },
  remove(id) {
    return request(`/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
