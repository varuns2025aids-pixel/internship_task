export default function TaskCard({ task, onEdit, onDelete }) {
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
