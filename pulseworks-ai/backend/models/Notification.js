import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    activity: { type: mongoose.Schema.Types.ObjectId, ref: "Activity", required: true },
    type: { type: String, enum: ["task", "chat"], required: true },
    message: { type: String, required: true, trim: true, maxlength: 220 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

notificationSchema.index({ recipient: 1, readAt: 1, createdAt: -1 });
notificationSchema.virtual("id").get(function getId() {
  return this._id.toString();
});
notificationSchema.set("toJSON", {
  transform(_document, result) {
    delete result._id;
    delete result.__v;
    delete result.recipient;
    delete result.activity;
    return result;
  },
});

export default mongoose.model("Notification", notificationSchema);
