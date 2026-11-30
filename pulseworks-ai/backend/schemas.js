import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email().max(254);
const nameSchema = z.string().trim().min(2).max(80);
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must use YYYY-MM-DD format")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Due date must be a real calendar date")
  .refine((value) => value >= new Date().toISOString().slice(0, 10), "Due date cannot be in the past");

const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(20).regex(/^[a-z0-9-]+$/))
  .max(5);

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid user identifier");

export const userCreateSchema = z.object({
  name: nameSchema,
  email: emailSchema,
});

export const userUpdateSchema = userCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "Provide at least one field to update"
);

const taskFields = {
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(500),
  priority: z.enum(["low", "medium", "high"]),
  assignee: z.union([z.literal(""), emailSchema]),
  dueDate: dateSchema,
  tags: tagsSchema,
  userId: objectIdSchema.nullable(),
};

export const taskCreateSchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional().default(""),
  priority: taskFields.priority.optional().default("medium"),
  assignee: taskFields.assignee.optional().default(""),
  dueDate: taskFields.dueDate,
  tags: taskFields.tags.optional().default([]),
  userId: taskFields.userId.optional().default(null),
});

export const taskUpdateSchema = z
  .object({
    title: taskFields.title.optional(),
    description: taskFields.description.optional(),
    priority: taskFields.priority.optional(),
    assignee: taskFields.assignee.optional(),
    dueDate: taskFields.dueDate.optional(),
    tags: taskFields.tags.optional(),
    userId: taskFields.userId.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const idParamSchema = z.object({ id: objectIdSchema });
export const taskQuerySchema = z.object({ userId: objectIdSchema.optional() });
