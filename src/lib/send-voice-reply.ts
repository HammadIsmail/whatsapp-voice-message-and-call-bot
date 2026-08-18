import { randomUUID } from "node:crypto";
import { uploadAudio } from "@/lib/cloudinary-audio";
import { addMessage } from "@/lib/messages";

export async function sendVoiceReply({ waId, text, voiceId, contactName }: { waId: string; text: string; voiceId: string; contactName?: string }) {
  const phoneNumberId = process.env.PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID;
  const required = ["UPLIFT_API_KEY", "WHATSAPP_TOKEN", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"] as const;
  const missing: string[] = required.filter((key) => !process.env[key]);
  if (!phoneNumberId) missing.push("PHONE_NUMBER_ID");
  if (missing.length) throw new Error(`Missing configuration: ${missing.join(", ")}`);

  const synthesis = await fetch("https://api.upliftai.org/v1/synthesis/text-to-speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.UPLIFT_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ voiceId, text, outputFormat: "MP3_22050_128" }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!synthesis.ok) throw new Error(`Uplift returned ${synthesis.status}: ${await synthesis.text()}`);
  const uploaded = await uploadAudio(Buffer.from(await synthesis.arrayBuffer()));
  const whatsapp = await fetch(`https://graph.facebook.com/v25.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: waId, type: "audio", audio: { link: uploaded.secure_url } }),
    signal: AbortSignal.timeout(30_000),
  });
  const result = await whatsapp.json() as { messages?: Array<{ id: string }>; error?: { message?: string } };
  if (!whatsapp.ok || !result.messages?.[0]?.id) throw new Error(result.error?.message || `WhatsApp returned ${whatsapp.status}`);
  const id = result.messages[0]?.id || randomUUID();
  await addMessage({ id, waId, contactName: contactName || waId, direction: "outbound", type: "audio", text, timestamp: new Date().toISOString(), status: "sent", audioUrl: uploaded.secure_url, voiceId });
  return { id, audioUrl: uploaded.secure_url };
}
