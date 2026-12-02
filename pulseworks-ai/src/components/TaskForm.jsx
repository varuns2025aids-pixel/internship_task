import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { taskSchema, PRIORITIES, parseTags } from "../schemas/taskSchema";

const defaults = {
  title: "",
  description: "",
  priority: "medium",
  assignee: "",
  dueDate: "",
  tags: "",
};
const maxAttachmentSize = 5 * 1024 * 1024;
const allowedAttachmentTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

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

export default function TaskForm({ onCreate }) {
  const [submitError, setSubmitError] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [attachmentError, setAttachmentError] = useState("");
  const attachmentInput = useRef(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const descLen = watch("description")?.length ?? 0;

  const submit = async (values) => {
    setSubmitError("");
    try {
      await onCreate({
        ...values,
        title: values.title.trim(),
        description: values.description.trim(),
        tags: parseTags(values.tags),
        ...(attachment && { attachment }),
      });
      reset(defaults);
      setAttachment(null);
      if (attachmentInput.current) attachmentInput.current.value = "";
    } catch (error) {
      setSubmitError(error.message);
    }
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
      <h2>Create task</h2>

      <Field label="Title *" name="title" error={errors.title}>
        <input id="title" {...register("title")} aria-invalid={!!errors.title} />
      </Field>

      <Field label={`Description (${descLen}/500)`} name="description" error={errors.description}>
        <textarea id="description" rows={3} {...register("description")} />
      </Field>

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

      <button className="btn" type="submit" disabled={isSubmitting}>
        Add task
      </button>
      {submitError && <p className="field__error" role="alert">{submitError}</p>}
    </form>
  );
}
