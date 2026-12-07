import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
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
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 bytes");

export const userCreateSchema = z.object({
  name: nameSchema,
  email: emailSchema,
});

export const authRegisterSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const authLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const adminUserCreateSchema = userCreateSchema.extend({
  password: passwordSchema,
  role: z.enum(["admin", "member"]).optional().default("member"),
});

export const userUpdateSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    role: z.enum(["admin", "member"]).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

const taskFields = {
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().max(500),
  priority: z.enum(["low", "medium", "high"]),
  status: z.enum(["pending", "in-progress", "completed"]),
  assignee: z.union([z.literal(""), emailSchema]),
  dueDate: dateSchema,
  tags: tagsSchema,
  userId: objectIdSchema.nullable(),
};

export const taskCreateSchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional().default(""),
  priority: taskFields.priority.optional().default("medium"),
  status: taskFields.status.optional().default("pending"),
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
    status: taskFields.status.optional(),
    assignee: taskFields.assignee.optional(),
    dueDate: taskFields.dueDate.optional(),
    tags: taskFields.tags.optional(),
    userId: taskFields.userId.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const taskSummarySchema = z.object({
  title: taskFields.title,
  description: taskFields.description.optional().default(""),
  priority: taskFields.priority.optional().default("medium"),
  status: taskFields.status.optional().default("pending"),
  dueDate: z.string().trim().max(40).optional().default(""),
  tags: taskFields.tags.optional().default([]),
});

export const chatMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(1000, "Message must be 1000 characters or fewer"),
});

export const idParamSchema = z.object({ id: objectIdSchema });
export const taskQuerySchema = z.object({ userId: objectIdSchema.optional() });
