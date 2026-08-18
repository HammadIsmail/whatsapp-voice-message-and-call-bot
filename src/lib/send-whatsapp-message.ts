import { randomUUID } from "node:crypto";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { addMessage, type Message } from "@/lib/messages";

function configuration() {
  const phoneNumberId = process.env.PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!process.env.WHATSAPP_TOKEN || !phoneNumberId) throw new Error("WhatsApp credentials are not configured.");
  return { phoneNumberId, token: process.env.WHATSAPP_TOKEN };
}

async function graphSend(waId: string, type: "text" | "audio" | "image" | "video", content: Record<string, unknown>) {
  const { phoneNumberId, token } = configuration();
  const response = await fetch(`https://graph.facebook.com/v25.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: waId, type, [type]: content }),
    signal: AbortSignal.timeout(30_000),
  });
  const result = await response.json() as { messages?: Array<{ id: string }>; error?: { message?: string } };
  if (!response.ok || !result.messages?.[0]?.id) throw new Error(result.error?.message || `WhatsApp returned ${response.status}`);
  return result.messages[0]?.id || randomUUID();
}

export async function sendTextMessage(waId: string, text: string) {
  const id = await graphSend(waId, "text", { body: text, preview_url: false });
  await addMessage({ id, waId, contactName: waId, direction: "outbound", type: "text", text, timestamp: new Date().toISOString(), status: "sent" });
  return { id };
}

export async function sendCallPermissionRequest(waId: string) {
  const { phoneNumberId, token } = configuration();
  const response = await fetch(`https://graph.facebook.com/v26.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: waId,
      type: "interactive",
      interactive: {
        type: "call_permission_request",
        body: { text: "Please allow us to call you on WhatsApp so we can assist you." },
        action: { name: "call_permission_request" },
      },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const result = await response.json() as { messages?: Array<{ id: string }>; error?: { message?: string } };
  if (!response.ok) throw new Error(result.error?.message || `Permission request failed (${response.status}).`);
  return result.messages?.[0]?.id;
}

function uploadMedia(buffer: Buffer, type: "audio" | "image" | "video") {
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ resource_type: type === "image" ? "image" : "video", folder: `urdu-voice-agent/whatsapp/${type}` }, (error, result) => error || !result ? reject(error || new Error("Media upload failed")) : resolve(result));
    stream.end(buffer);
  });
}

export async function sendMediaMessage({ waId, file, type, caption }: { waId: string; file: File; type: "audio" | "image" | "video"; caption?: string }) {
  const uploaded = await uploadMedia(Buffer.from(await file.arrayBuffer()), type);
  const content = type === "audio" ? { link: uploaded.secure_url } : { link: uploaded.secure_url, ...(caption ? { caption } : {}) };
  const id = await graphSend(waId, type, content);
  const label = caption?.trim() || (type === "image" ? "Image" : type === "video" ? "Video" : "Voice message");
  await addMessage({ id, waId, contactName: waId, direction: "outbound", type: type as Message["type"], text: label, timestamp: new Date().toISOString(), status: "sent", audioUrl: uploaded.secure_url });
  return { id, mediaUrl: uploaded.secure_url };
}
