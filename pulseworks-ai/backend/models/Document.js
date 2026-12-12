import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    filename: { type: String, required: true, trim: true, maxlength: 180 },
    mimeType: { type: String, required: true },
    chunkCount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["ready", "failed"], default: "ready" },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

documentSchema.virtual("id").get(function getId() { return this._id.toString(); });
documentSchema.set("toJSON", { transform(_doc, result) {
  result.id = result._id.toString();
  delete result._id;
  delete result.__v;
  return result;
} });

export default mongoose.model("Document", documentSchema);
