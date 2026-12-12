import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { aiApi } from "../lib/api";
import { taskSchema, PRIORITIES, STATUSES, parseTags } from "../schemas/taskSchema";

const defaults = {
  title: "",
  description: "",
  priority: "medium",
  status: "pending",
  assignee: "",
  dueDate: "",
  tags: "",
};
const maxAttachmentSize = 5 * 1024 * 1024;
const allowedAttachmentTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const allowedDocumentTypes = ["text/plain", "text/markdown", "text/csv", "application/json", "application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

// Defined outside the form so inputs keep focus between renders
function Field({ label, name, error, children }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {error && (
        <p className="field__error" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

export default function TaskForm({ onCreate, onUpdate, editingTask, onCancelEdit }) {
  const [submitError, setSubmitError] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [document, setDocument] = useState(null);
  const [attachmentError, setAttachmentError] = useState("");
  const attachmentInput = useRef(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const descLen = watch("description")?.length ?? 0;

  const summarize = async () => {
    setSummaryError("");
    setIsSummarizing(true);
    try {
      const values = getValues();
      const summary = await aiApi.summarizeTask({
        title: values.title,
        description: values.description,
        priority: values.priority,
        status: values.status,
        dueDate: values.dueDate,
        tags: parseTags(values.tags),
      });
      setValue("description", summary, { shouldDirty: true, shouldValidate: true });
    } catch (error) {
      setSummaryError(error.message);
    } finally {
      setIsSummarizing(false);
    }
  };

  useEffect(() => {
    if (!editingTask) {
      reset(defaults);
      return;
    }
    reset({
      title: editingTask.title || "",
      description: editingTask.description || "",
      priority: editingTask.priority || "medium",
      status: editingTask.status || "pending",
      assignee: editingTask.assignee || "",
      dueDate: editingTask.dueDate || "",
      tags: (editingTask.tags || []).join(", "),
    });
  }, [editingTask, reset]);

  const submit = async (values) => {
    setSubmitError("");
    try {
      const valuesToSave = {
        ...values,
        title: values.title.trim(),
        description: values.description.trim(),
        tags: parseTags(values.tags),
        ...(!editingTask && attachment && { attachment }),
        ...(!editingTask && document && { document }),
      };
      if (editingTask) {
        await onUpdate(editingTask.id, valuesToSave);
      } else {
        await onCreate(valuesToSave);
      }
      reset(defaults);
      setAttachment(null);
      setDocument(null);
      if (attachmentInput.current) attachmentInput.current.value = "";
    } catch (error) {
      setSubmitError(error.message);
    }
  };

  const selectDocument = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (file && file.size > 10 * 1024 * 1024) return setAttachmentError("Document must be 10 MB or smaller");
    if (file && !allowedDocumentTypes.includes(file.type)) return setAttachmentError("Choose a PDF, DOCX, TXT, Markdown, CSV, or JSON file");
    setDocument(file);
    setAttachmentError("");
  };

  const selectAttachment = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (file && file.size > maxAttachmentSize) {
      setAttachment(null);
      setAttachmentError("Attachment must be 5 MB or smaller");
      event.target.value = "";
      return;
    }
    if (file && !allowedAttachmentTypes.includes(file.type)) {
      setAttachment(null);
      setAttachmentError("Choose a JPEG, PNG, GIF, or WebP image");
      event.target.value = "";
      return;
    }
    setAttachment(file);
    setAttachmentError("");
  };

  return (
    <form className="task-form" onSubmit={handleSubmit(submit)} noValidate>
      <h2>{editingTask ? "Edit task" : "Create task"}</h2>

      <Field label="Title *" name="title" error={errors.title}>
        <input id="title" {...register("title")} aria-invalid={!!errors.title} />
      </Field>

      <Field label={`Description (${descLen}/500)`} name="description" error={errors.description}>
        <textarea id="description" rows={3} {...register("description")} />
      </Field>
      <button
        className="btn btn--secondary"
        type="button"
        onClick={summarize}
        disabled={isSummarizing || isSubmitting}
      >
        {isSummarizing ? "Summarizing…" : "Summarize with AI"}
      </button>
      <p className="field__hint">Task details are sent to the configured AI provider. Avoid sensitive information.</p>
      {summaryError && <p className="field__error" role="alert">{summaryError}</p>}

      <div className="row">
        <Field label="Priority" name="priority" error={errors.priority}>
          <select id="priority" {...register("priority")}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" name="status" error={errors.status}>
          <select id="status" {...register("status")}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="row">
        <Field label="Due date *" name="dueDate" error={errors.dueDate}>
          <input id="dueDate" type="date" {...register("dueDate")} aria-invalid={!!errors.dueDate} />
        </Field>
      </div>

      <Field label="Assignee email" name="assignee" error={errors.assignee}>
        <input id="assignee" type="email" {...register("assignee")} aria-invalid={!!errors.assignee} />
      </Field>

      <Field label="Tags (comma separated)" name="tags" error={errors.tags}>
        <input id="tags" placeholder="frontend, urgent" {...register("tags")} aria-invalid={!!errors.tags} />
      </Field>

      <Field label="Image attachment (max 5 MB)" name="attachment">
        <input
          id="attachment"
          ref={attachmentInput}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={selectAttachment}
          aria-invalid={!!attachmentError}
        />
        {attachmentError && <p className="field__error" role="alert">{attachmentError}</p>}
      </Field>
      <Field label="Document to ask questions about (max 10 MB)" name="document">
        <input id="document" type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" onChange={selectDocument} />
        {document && <p className="field__hint">{document.name} will be indexed after the task is created.</p>}
      </Field>

      <button className="btn" type="submit" disabled={isSubmitting}>
        {editingTask ? "Update task" : "Add task"}
      </button>
      {editingTask && (
        <button className="btn btn--secondary" type="button" onClick={onCancelEdit}>
          Cancel editing
        </button>
      )}
      {submitError && <p className="field__error" role="alert">{submitError}</p>}
    </form>
  );
}
