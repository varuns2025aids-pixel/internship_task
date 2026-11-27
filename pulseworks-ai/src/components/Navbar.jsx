export default function Navbar({ onMenuClick }) {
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
      <div className="navbar__avatar" aria-label="User menu">V</div>
    </header>
  );
}
