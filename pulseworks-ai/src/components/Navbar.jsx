import { useState } from "react";

export default function Navbar({
  onMenuClick,
  user,
  onLogout,
  searchQuery,
  onSearchChange,
  notifications = [],
  unreadCount = 0,
  onMarkAllRead,
  onMarkRead,
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);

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
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <span className="navbar__identity">
        <strong>{user.name}</strong>
        <small>{user.role}</small>
      </span>
      <div className="notification-menu">
        <button
          className="notification-button"
          type="button"
          aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
          aria-expanded={notificationsOpen}
          onClick={() => setNotificationsOpen((open) => !open)}
        >
          ♢{unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
        </button>
        {notificationsOpen && (
          <section className="notification-popover" aria-label="Notifications">
            <header>
              <strong>Notifications</strong>
              {unreadCount > 0 && (
                <button className="text-button" type="button" onClick={onMarkAllRead}>
                  Mark all read
                </button>
              )}
            </header>
            {notifications.length === 0 ? (
              <p className="notification-empty">You’re all caught up.</p>
            ) : (
              <ul>
                {notifications.map((notification) => (
                  <li className={notification.readAt ? "" : "is-unread"} key={notification.id}>
                    <span className={`notification-dot notification-dot--${notification.type}`} />
                    <button
                      type="button"
                      className="notification-item"
                      onClick={() => !notification.readAt && onMarkRead(notification.id)}
                    >
                      <span>{notification.message}</span>
                      <small>{new Date(notification.createdAt).toLocaleString()}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
      <button className="text-button navbar__logout" type="button" onClick={onLogout}>Sign out</button>
      <div className="navbar__avatar" aria-hidden="true">{user.name[0]?.toUpperCase()}</div>
    </header>
  );
}
