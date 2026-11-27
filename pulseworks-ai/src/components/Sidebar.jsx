const LINKS = [
  { id: "dashboard", label: "Dashboard", icon: "▦" },
  { id: "tasks", label: "Tasks", icon: "✓" },
  { id: "files", label: "Attachments", icon: "📎" },
  { id: "chat", label: "Collaboration", icon: "💬" },
  { id: "ai", label: "Document AI", icon: "✨" },
];

export default function Sidebar({ open, active, onSelect, onClose }) {
  return (
    <>
      <aside className={`sidebar ${open ? "sidebar--open" : ""}`}>
        <nav>
          {LINKS.map((l) => (
            <button
              key={l.id}
              className={`sidebar__link ${active === l.id ? "is-active" : ""}`}
              onClick={() => {
                onSelect(l.id);
                onClose();
              }}
            >
              <span aria-hidden>{l.icon}</span> {l.label}
            </button>
          ))}
        </nav>
      </aside>
      {open && <div className="overlay" onClick={onClose} />}
    </>
  );
}
