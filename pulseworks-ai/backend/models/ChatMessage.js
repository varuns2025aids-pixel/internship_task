import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    senderName: { type: String, required: true, trim: true, maxlength: 80 },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

chatMessageSchema.index({ createdAt: -1 });
chatMessageSchema.virtual("id").get(function getId() {
  return this._id.toString();
});
chatMessageSchema.set("toJSON", {
  transform(_document, result) {
    delete result._id;
    delete result.__v;
    delete result.sender;
    return result;
  },
});

export default mongoose.model("ChatMessage", chatMessageSchema);
