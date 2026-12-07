const LINKS = [
  { id: "tasks", label: "Tasks", icon: "✓" },
  { id: "workspace", label: "Workspace", icon: "◉" },
  { id: "analytics", label: "Analytics", icon: "◷" },
  { id: "settings", label: "Settings", icon: "⚙" },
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
              aria-current={active === l.id ? "page" : undefined}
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
