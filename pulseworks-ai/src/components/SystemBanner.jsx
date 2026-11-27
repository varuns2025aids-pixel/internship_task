import { useEffect, useState } from "react";

const MESSAGE = import.meta.env.VITE_SYSTEM_BANNER_MESSAGE?.trim();
const LEVEL = import.meta.env.VITE_SYSTEM_BANNER_LEVEL?.trim() || "info";
const DISMISS_KEY = "pw_banner_dismissed";

export default function SystemBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === MESSAGE;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Offline state overrides everything and cannot be dismissed
  if (!online) {
    return (
      <div className="banner banner--critical" role="alert">
        You are offline. Changes will not sync until you reconnect.
      </div>
    );
  }

  if (!MESSAGE || dismissed) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, MESSAGE);
    } catch {}
    setDismissed(true);
  };

  return (
    <div className={`banner banner--${LEVEL}`} role="status">
      <span>{MESSAGE}</span>
      <button className="banner__close" onClick={dismiss} aria-label="Dismiss banner">
        ×
      </button>
    </div>
  );
}
