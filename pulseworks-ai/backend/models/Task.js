import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: "" },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
    },
    assignee: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      default: "",
      validate: (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    },
    dueDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      validate: (value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
      },
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 20 }],
      default: [],
      validate: [
        (tags) => tags.length <= 5 && tags.every((tag) => /^[a-z0-9-]{1,20}$/.test(tag)),
        "Task tags must be lowercase alphanumeric values or hyphens, with at most 5 tags",
      ],
    },
    attachment: {
      type: String,
      default: null,
      validate: {
        validator: (value) => value === null || /^https:\/\//i.test(value),
        message: "Task attachment URLs must use HTTPS",
      },
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

taskSchema.index({ user: 1, dueDate: 1 });
taskSchema.virtual("id").get(function getId() {
  return this._id.toString();
});

taskSchema.set("toJSON", {
  transform(_document, result) {
    result.id = result._id.toString();
    delete result._id;
    delete result.__v;
    return result;
  },
});

export default mongoose.model("Task", taskSchema);
