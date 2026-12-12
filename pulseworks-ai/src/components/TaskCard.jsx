import { useEffect, useState } from "react";
import { documentApi } from "../lib/api";

export default function TaskCard({ task, onEdit, onDelete }) {
  const [document, setDocument] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");
  useEffect(() => { documentApi.get(task.id).then(setDocument).catch(() => {}); }, [task.id]);
  const ask = async (event) => {
    event.preventDefault();
    setAskError(""); setAnswer(""); setAsking(true);
    try { setAnswer(await documentApi.ask(task.id, question)); setQuestion(""); }
    catch (error) { setAskError(error.message); }
    finally { setAsking(false); }
  };
  return (
    <article className="task-card">
      <header className="task-card__head">
        <h3>{task.title}</h3>
        <div className="task-card__badges">
          <span className={`badge badge--${task.priority}`}>{task.priority}</span>
          <span className="badge badge--status">{task.status || "pending"}</span>
        </div>
      </header>
      {task.description && <p className="task-card__desc">{task.description}</p>}
      {task.attachment && (
        <a href={task.attachment} target="_blank" rel="noreferrer">
          <img className="task-card__attachment" src={task.attachment} alt={`${task.title} attachment`} loading="lazy" />
        </a>
      )}
      {document && <div className="document-qa">
        <p className="document-qa__name">📄 {document.filename}</p>
        <form onSubmit={ask} className="document-qa__form">
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask about this document…" maxLength={500} required />
          <button className="text-button" disabled={asking}>{asking ? "Asking…" : "Ask"}</button>
        </form>
        {answer && <p className="document-qa__answer">{answer}</p>}
        {askError && <p className="field__error">{askError}</p>}
      </div>}
      <dl className="task-card__meta">
        <div>
          <dt>Due</dt>
          <dd>{task.dueDate}</dd>
        </div>
        {task.assignee && (
          <div>
            <dt>Assignee</dt>
            <dd>{task.assignee}</dd>
          </div>
        )}
      </dl>
      {task.tags.length > 0 && (
        <ul className="tags">
          {task.tags.map((t) => (
            <li key={t}>#{t}</li>
          ))}
        </ul>
      )}
      <div className="task-card__actions">
        <button className="text-button" type="button" onClick={() => onEdit(task)}>
          Edit
        </button>
        <button className="text-button text-button--danger" type="button" onClick={() => onDelete(task.id)}>
          Delete
        </button>
      </div>
    </article>
  );
}
