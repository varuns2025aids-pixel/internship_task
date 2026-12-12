import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import SystemBanner from "./components/SystemBanner";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import TaskCard from "./components/TaskCard";
import TaskForm from "./components/TaskForm";
import AuthForm from "./components/AuthForm";
import WorkspaceHub from "./components/WorkspaceHub";
import { authApi, taskApi, workspaceApi, documentApi } from "./lib/api";
import { BACKEND_URL } from "./lib/service";

const API_URL = "https://jsonplaceholder.typicode.com/todos?userId=1&_limit=5";
function mergeRecent(previous, incoming) {
  const items = new Map(previous.map((item) => [item.id, item]));
  for (const item of incoming) items.set(item.id, item);
  return [...items.values()]
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
    .slice(0, 50);
}

function Analytics({ tasks }) {
  const [apiItems, setApiItems] = useState([]);
  const [apiState, setApiState] = useState("loading");
  const [retry, setRetry] = useState(0);
  const completedCount = apiItems.filter((item) => item.completed).length;

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 10000);
    setApiState("loading");

    fetch(API_URL, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("The external service returned an error.");
        return response.json();
      })
      .then((data) => {
        if (
          !Array.isArray(data) ||
          !data.every(
            (item) =>
              item &&
              Number.isInteger(item.id) &&
              typeof item.title === "string" &&
              typeof item.completed === "boolean"
          )
        ) {
          throw new Error("The external service returned an unexpected response.");
        }
        setApiItems(data.slice(0, 5));
        setApiState("ready");
      })
      .catch((error) => {
        if (error.name === "AbortError") {
          if (timedOut) setApiState("error");
          return;
        }
        if (!controller.signal.aborted) setApiState("error");
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [retry]);

  const highPriority = tasks.filter((task) => task.priority === "high").length;
  const priorities = ["high", "medium", "low"].map((priority) => ({
    priority,
    count: tasks.filter((task) => task.priority === priority).length,
  }));
  const taskTotal = tasks.length || 1;

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE OVERVIEW</p>
          <h2>Analytics</h2>
          <p className="page-subtitle">A clear view of your team’s work and momentum.</p>
        </div>
        <span className="date-chip">Live workspace data</span>
      </div>

      <div className="stat-grid">
        <article className="stat-card">
          <span className="stat-icon stat-icon--purple">▦</span>
          <p>Total tasks</p><strong>{tasks.length}</strong>
          <span className="stat-note">Created in this workspace</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-icon--orange">↗</span>
          <p>High priority</p><strong>{highPriority}</strong>
          <span className="stat-note">Needs focused attention</span>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-icon--green">✓</span>
          <p>External sample complete</p><strong>{apiState === "ready" ? `${completedCount}/${apiItems.length}` : "—"}</strong>
          <span className="stat-note">Read-only public API sample</span>
        </article>
      </div>

      <div className="analytics-grid">
        <section className="panel">
          <div className="panel-heading">
            <div><h3>Priority breakdown</h3><p>Tasks grouped by urgency</p></div>
            <span className="panel-mark">◎</span>
          </div>
          {tasks.length === 0 ? (
            <p className="empty">Add tasks to see your priority breakdown.</p>
          ) : (
            <div className="priority-list">
              {priorities.map(({ priority, count }) => (
                <div className="priority-row" key={priority}>
                  <div className="priority-label"><span className={`priority-dot priority-dot--${priority}`} />{priority}<strong>{count}</strong></div>
                  <div className="progress-track"><span className={`progress-fill progress-fill--${priority}`} style={{ width: `${(count / taskTotal) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div><h3>Public API sample</h3><p>Example items from JSONPlaceholder</p></div>
            <span className="api-status"><i /> {apiState === "ready" ? "Connected" : apiState === "loading" ? "Loading" : "Unavailable"}</span>
          </div>
          {apiState === "loading" && <p className="empty" role="status">Loading sample items…</p>}
          {apiState === "error" && (
            <div className="api-error" role="alert">
              <p>Couldn’t load sample items. Your workspace data is unaffected.</p>
              <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Try again</button>
            </div>
          )}
          {apiState === "ready" && (
            <ul className="api-list">
              {apiItems.map((item) => (
                <li key={item.id}>
                  <span className={`api-check ${item.completed ? "is-done" : ""}`}>{item.completed ? "✓" : ""}</span>
                  <span>{item.title}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="api-footnote">Fetched securely over HTTPS · Read-only · No account data sent</p>
        </section>
      </div>
    </div>
  );
}

function Settings() {
  const [preferences, setPreferences] = useState({ updates: true, reminders: false });
  const toggle = (key) => setPreferences((current) => ({ ...current, [key]: !current[key] }));

  return (
    <div className="page settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">MAKE IT YOURS</p>
          <h2>Settings</h2>
          <p className="page-subtitle">Manage your workspace preferences.</p>
        </div>
      </div>
      <section className="panel settings-panel">
        <div className="panel-heading"><div><h3>Notifications</h3><p>Choose what you’d like to hear about.</p></div><span className="panel-mark">⚙</span></div>
        <label className="setting-row">
          <span><strong>Product updates</strong><small>Get occasional updates about new features.</small></span>
          <input type="checkbox" checked={preferences.updates} onChange={() => toggle("updates")} />
        </label>
        <label className="setting-row">
          <span><strong>Task reminders</strong><small>Receive a reminder when a task is coming up.</small></span>
          <input type="checkbox" checked={preferences.reminders} onChange={() => toggle("reminders")} />
        </label>
        <p className="settings-note" role="status">Preferences apply to this session.</p>
      </section>
      <section className="panel workspace-panel">
        <p className="eyebrow">WORKSPACE</p>
        <h3>PulseWorks team</h3>
        <p>Your tasks are saved in your PulseWorks workspace. External sample data is fetched read-only and never mixed into your task list.</p>
      </section>
    </div>
  );
}

function Tasks({ tasks, searchQuery, onCreate, onUpdate, onDelete, editingTask, onEdit, onCancelEdit }) {
  const query = searchQuery.trim().toLowerCase();
  const visibleTasks = query
    ? tasks.filter((task) =>
        [task.title, task.description, task.assignee, task.dueDate, task.priority, task.status, ...task.tags]
          .some((value) => value.toLowerCase().includes(query))
      )
    : tasks;

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR WORKSPACE</p>
          <h2>Tasks</h2>
          <p className="page-subtitle">Plan the work. Make meaningful progress.</p>
        </div>
        <span className="date-chip">{tasks.length} {tasks.length === 1 ? "task" : "tasks"}</span>
      </div>
      <div className="tasks-layout">
        <section><TaskForm onCreate={onCreate} onUpdate={onUpdate} editingTask={editingTask} onCancelEdit={onCancelEdit} /></section>
        <section className="task-list-section">
          <div className="section-title"><div><h3>Your tasks</h3><p>Everything you’re working on</p></div><span className="count-chip">{visibleTasks.length}</span></div>
          {tasks.length === 0 ? (
            <div className="empty-state"><span>✦</span><strong>No tasks yet</strong><p>Create your first task to get the ball rolling.</p></div>
          ) : visibleTasks.length === 0 ? (
            <div className="empty-state"><strong>No matching tasks</strong><p>Try a different search term.</p></div>
          ) : (
            <div className="grid">{visibleTasks.map((task) => <TaskCard key={task.id} task={task} onEdit={onEdit} onDelete={onDelete} />)}</div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [active, setActive] = useState("tasks");
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [tasks, setTasks] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [taskError, setTaskError] = useState("");
  const [editingTask, setEditingTask] = useState(null);
  const [activity, setActivity] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [workspaceError, setWorkspaceError] = useState("");
  const [realtimeError, setRealtimeError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  useEffect(() => {
    let activeRequest = true;
    authApi.me()
      .then((authenticatedUser) => {
        if (activeRequest) setUser(authenticatedUser);
      })
      .catch((error) => {
        if (activeRequest && error.status !== 401) setAuthError(error.message);
      })
      .finally(() => {
        if (activeRequest) setAuthLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setTasks([]);
      return undefined;
    }
    let activeRequest = true;
    setLoadError("");
    taskApi.list()
      .then((items) => {
        if (activeRequest) setTasks(items);
      })
      .catch((error) => {
        if (activeRequest) {
          setLoadError(error.message);
          if (error.status === 401) setUser(null);
        }
      });
    return () => {
      activeRequest = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setActivity([]);
      setChatMessages([]);
      setNotifications([]);
      setSocketConnected(false);
      return undefined;
    }

    let activeRequest = true;
    setWorkspaceError("");
    setRealtimeError("");
    const socket = io(BACKEND_URL, { withCredentials: true, path: "/api/socket.io" });

    socket.on("connect", () => {
      setSocketConnected(true);
      setRealtimeError("");
    });
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("connect_error", (error) => {
      setSocketConnected(false);
      setRealtimeError(`Live connection unavailable: ${error.message}`);
    });
    socket.on("activity:new", (item) => setActivity((previous) => mergeRecent(previous, [item])));
    socket.on("chat:message", (item) => setChatMessages((previous) => mergeRecent(previous, [item])));
    socket.on("notification:new", (item) => setNotifications((previous) => mergeRecent(previous, [item])));
    socket.on("notification:read", ({ id }) => {
      setNotifications((previous) => previous.map((item) =>
        item.id === id ? { ...item, readAt: item.readAt || new Date().toISOString() } : item
      ));
    });
    socket.on("notification:read-all", () => {
      const readAt = new Date().toISOString();
      setNotifications((previous) => previous.map((item) => ({ ...item, readAt })));
    });

    workspaceApi.activity()
      .then((items) => {
        if (activeRequest) setActivity((previous) => mergeRecent(previous, items));
      })
      .catch((error) => {
        if (activeRequest) {
          setWorkspaceError(error.message);
          if (error.status === 401) setUser(null);
        }
      });
    workspaceApi.messages()
      .then((items) => {
        if (activeRequest) setChatMessages((previous) => mergeRecent(previous, items));
      })
      .catch((error) => {
        if (activeRequest) {
          setWorkspaceError(error.message);
          if (error.status === 401) setUser(null);
        }
      });
    workspaceApi.notifications()
      .then(({ items }) => {
        if (activeRequest) setNotifications((previous) => mergeRecent(previous, items));
      })
      .catch((error) => {
        if (activeRequest) {
          setWorkspaceError(error.message);
          if (error.status === 401) setUser(null);
        }
      });

    return () => {
      activeRequest = false;
      socket.disconnect();
    };
  }, [user]);

  const authenticate = async (mode, credentials) => {
    const authenticatedUser = await authApi[mode](credentials);
    setAuthError("");
    setUser(authenticatedUser);
  };

  const logout = async () => {
    try {
      await authApi.logout();
      setUser(null);
      setAuthError("");
    } catch (error) {
      setAuthError(error.message);
    }
  };

  const createTask = async (task) => {
    try {
      const created = await taskApi.create(task);
      setTasks((previous) => [created, ...previous]);
      if (task.document) await documentApi.upload(created.id, task.document);
      return created;
    } catch (error) {
      if (error.status === 401) setUser(null);
      throw error;
    }
  };

  const deleteTask = async (id) => {
    setTaskError("");
    try {
      await taskApi.remove(id);
      setTasks((previous) => previous.filter((task) => task.id !== id));
    } catch (error) {
      setTaskError(error.message);
      if (error.status === 401) setUser(null);
    }
  };

  const updateTask = async (id, task) => {
    try {
      const updated = await taskApi.update(id, task);
      setTasks((previous) => previous.map((item) => (item.id === id ? updated : item)));
      setEditingTask(null);
    } catch (error) {
      if (error.status === 401) setUser(null);
      throw error;
    }
  };

  const sendWorkspaceMessage = async (body) => {
    try {
      const message = await workspaceApi.sendMessage(body);
      setChatMessages((previous) => mergeRecent(previous, [message]));
    } catch (error) {
      if (error.status === 401) setUser(null);
      throw error;
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const result = await workspaceApi.markNotificationRead(id);
      setNotifications((previous) => previous.map((item) =>
        item.id === id ? result.data : item
      ));
    } catch (error) {
      setWorkspaceError(error.message);
      if (error.status === 401) setUser(null);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await workspaceApi.markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((previous) => previous.map((item) => ({ ...item, readAt })));
    } catch (error) {
      setWorkspaceError(error.message);
      if (error.status === 401) setUser(null);
    }
  };

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <div className="app">
      <SystemBanner />
      {authLoading ? (
        <main className="auth-page"><p role="status">Checking your session…</p></main>
      ) : !user ? (
        <>
          {authError && <p className="field__error auth-error" role="alert">{authError}</p>}
          <AuthForm onAuthenticate={authenticate} />
        </>
      ) : (
      <>
      <Navbar
        user={user}
        onLogout={logout}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onMenuClick={() => setSidebarOpen((open) => !open)}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkRead={markNotificationRead}
        onMarkAllRead={markAllNotificationsRead}
      />
      <div className="shell">
        <Sidebar
          open={sidebarOpen}
          active={active}
          onSelect={setActive}
          onClose={() => setSidebarOpen(false)}
        />
        <main className="content">
          {authError && <p className="field__error" role="alert">{authError}</p>}
          {active === "tasks" && (
            <>
              {loadError && <p className="field__error" role="alert">Couldn’t load tasks: {loadError}</p>}
              {taskError && <p className="field__error" role="alert">{taskError}</p>}
              <Tasks
                tasks={tasks}
                searchQuery={searchQuery}
                onCreate={createTask}
                onUpdate={updateTask}
                onDelete={deleteTask}
                editingTask={editingTask}
                onEdit={setEditingTask}
                onCancelEdit={() => setEditingTask(null)}
              />
            </>
          )}
          {active === "analytics" && <Analytics tasks={tasks} />}
          {active === "workspace" && (
            <WorkspaceHub
              activity={activity}
              messages={chatMessages}
              currentUser={user}
              isConnected={socketConnected}
              error={workspaceError || realtimeError}
              onSendMessage={sendWorkspaceMessage}
            />
          )}
          {active === "settings" && <Settings />}
        </main>
      </div>
      </>
      )}
    </div>
  );
}
