import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["task.created", "task.updated", "task.deleted", "chat.message"],
      required: true,
    },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorName: { type: String, required: true, trim: true, maxlength: 80 },
    message: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

activitySchema.index({ createdAt: -1 });
activitySchema.virtual("id").get(function getId() {
  return this._id.toString();
});
activitySchema.set("toJSON", {
  transform(_document, result) {
    delete result._id;
    delete result.__v;
    delete result.actor;
    return result;
  },
});

export default mongoose.model("Activity", activitySchema);
