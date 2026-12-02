import { v2 as cloudinary } from "cloudinary";
import { AppError } from "../middleware/errors.js";

export function uploadTaskAttachment(file) {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new AppError("Attachment uploads are not configured", 503);
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "pulseworks/tasks", resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.secure_url || !result.secure_url.startsWith("https://")) {
          return reject(new Error("Cloudinary did not return a secure attachment URL"));
        }
        resolve(result.secure_url);
      }
    );
    stream.end(file.buffer);
  });
}
