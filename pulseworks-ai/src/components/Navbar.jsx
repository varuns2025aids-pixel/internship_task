export default function Navbar({ onMenuClick, user, onLogout }) {
  return (
    <header className="navbar">
      <button className="navbar__menu" onClick={onMenuClick} aria-label="Toggle sidebar">
        ☰
      </button>
      <h1 className="navbar__brand">{import.meta.env.VITE_APP_NAME || "PulseWorks AI"}</h1>
      <input
        className="navbar__search"
        type="search"
        placeholder="Search tasks…"
        aria-label="Search tasks"
      />
      <span className="navbar__identity">
        <strong>{user.name}</strong>
        <small>{user.role}</small>
      </span>
      <button className="text-button navbar__logout" type="button" onClick={onLogout}>Sign out</button>
      <div className="navbar__avatar" aria-hidden="true">{user.name[0]?.toUpperCase()}</div>
    </header>
  );
}
