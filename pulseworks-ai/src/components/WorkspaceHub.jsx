import { useState } from "react";

function formatTime(value) {
  return new Date(value).toLocaleString();
}

export default function WorkspaceHub({
  activity,
  messages,
  currentUser,
  isConnected,
  error,
  onSendMessage,
}) {
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState("");
  const [sending, setSending] = useState(false);

  const submitMessage = async (event) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;

    setSendError("");
    setSending(true);
    try {
      await onSendMessage(body);
      setDraft("");
    } catch (requestError) {
      setSendError(requestError.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="page workspace-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR TEAM</p>
          <h2>Workspace</h2>
          <p className="page-subtitle">Live activity and conversation with your team.</p>
        </div>
        <span className={`realtime-status ${isConnected ? "is-connected" : ""}`}>
          <i /> {isConnected ? "Live" : "Reconnecting"}
        </span>
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
      <div className="workspace-hub-grid">
        <section className="panel activity-panel">
          <div className="panel-heading">
            <div><h3>Activity feed</h3><p>Recent team workspace updates</p></div>
            <span className="panel-mark" aria-hidden="true">◷</span>
          </div>
          {activity.length === 0 ? (
            <p className="workspace-empty">Workspace activity will appear here.</p>
          ) : (
            <ol className="activity-list">
              {activity.map((item) => (
                <li key={item.id}>
                  <span className={`activity-icon activity-icon--${item.type.startsWith("chat.") ? "chat" : "task"}`}>
                    {item.type.startsWith("chat.") ? "✉" : "✓"}
                  </span>
                  <div>
                    <p><strong>{item.actorName}</strong> {item.message}</p>
                    <time dateTime={item.createdAt}>{formatTime(item.createdAt)}</time>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="panel chat-panel">
          <div className="panel-heading">
            <div><h3>Team chat</h3><p>Messages are saved for the workspace</p></div>
            <span className={`chat-online ${isConnected ? "is-connected" : ""}`}>
              <i /> {isConnected ? "Connected" : "Offline"}
            </span>
          </div>
          <div className="chat-log" role="log" aria-live="polite" aria-label="Workspace chat messages">
            {messages.length === 0 ? (
              <p className="workspace-empty">No messages yet. Start the conversation.</p>
            ) : messages.map((message) => (
              <article
                className={`chat-message ${message.senderId === currentUser.id ? "chat-message--own" : ""}`}
                key={message.id}
              >
                <div className="chat-message__meta">
                  <strong>{message.senderName}</strong>
                  <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                </div>
                <p>{message.body}</p>
              </article>
            ))}
          </div>
          <form className="chat-compose" onSubmit={submitMessage}>
            <label className="sr-only" htmlFor="workspace-message">Message</label>
            <textarea
              id="workspace-message"
              rows={2}
              maxLength={1000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Write a message…"
              required
            />
            <button className="btn" type="submit" disabled={!draft.trim() || sending}>
              {sending ? "Sending…" : "Send"}
            </button>
          </form>
          {sendError && <p className="field__error" role="alert">{sendError}</p>}
        </section>
      </div>
    </div>
  );
}
