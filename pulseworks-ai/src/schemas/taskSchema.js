import { z } from "zod";

export const PRIORITIES = ["low", "medium", "high"];
export const STATUSES = ["pending", "in-progress", "completed"];

export const parseTags = (str = "") =>
  str
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

const todayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(80, "Title must be 80 characters or fewer"),

  description: z.string().trim().max(500, "Description must be 500 characters or fewer"),

  priority: z.enum(PRIORITIES),
  status: z.enum(STATUSES),

  assignee: z
    .string()
    .trim()
    .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address"),

  dueDate: z
    .string()
    .min(1, "Due date is required")
    .refine((v) => v >= todayLocal(), "Due date cannot be in the past"),

  tags: z
    .string()
    .refine((v) => parseTags(v).length <= 5, "Maximum 5 tags")
    .refine((v) => parseTags(v).every((t) => t.length <= 20), "Each tag must be 20 characters or fewer")
    .refine(
      (v) => parseTags(v).every((t) => /^[a-z0-9-]+$/.test(t)),
      "Tags may only use letters, numbers and hyphens"
    ),
});
