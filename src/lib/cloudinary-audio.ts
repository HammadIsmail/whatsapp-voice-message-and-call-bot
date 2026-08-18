import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

export async function uploadAudio(buffer: Buffer) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { resource_type: "video", folder: "urdu-voice-agent/whatsapp", format: "mp3" },
      (error, result) => error || !result ? reject(error || new Error("Cloudinary upload failed")) : resolve(result),
    );
    stream.end(buffer);
  });
}
