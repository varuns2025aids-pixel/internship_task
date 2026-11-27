import { useState } from "react";
import SystemBanner from "./components/SystemBanner";
import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import TaskCard from "./components/TaskCard";
import TaskForm from "./components/TaskForm";

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [active, setActive] = useState("dashboard");
  const [tasks, setTasks] = useState([]);

  return (
    <div className="app">
      <SystemBanner />
      <Navbar onMenuClick={() => setSidebarOpen((o) => !o)} />
      <div className="shell">
        <Sidebar
          open={sidebarOpen}
          active={active}
          onSelect={setActive}
          onClose={() => setSidebarOpen(false)}
        />
        <main className="content">
          <section>
            <TaskForm onCreate={(t) => setTasks((prev) => [t, ...prev])} />
          </section>
          <section>
            <h2>Tasks ({tasks.length})</h2>
            {tasks.length === 0 ? (
              <p className="empty">No tasks yet. Create your first one.</p>
            ) : (
              <div className="grid">
                {tasks.map((t) => (
                  <TaskCard key={t.id} task={t} />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
