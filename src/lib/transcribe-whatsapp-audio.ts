import OpenAI, { toFile } from "openai";
import { uploadAudio } from "@/lib/cloudinary-audio";

export async function transcribeWhatsAppAudio(mediaId: string, mimeType = "audio/ogg") {
  if (!process.env.WHATSAPP_TOKEN || !process.env.OPENAI_API_KEY) throw new Error("WhatsApp or OpenAI credentials are missing.");
  const metadataResponse = await fetch(`https://graph.facebook.com/v25.0/${mediaId}`, { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` }, signal: AbortSignal.timeout(20_000) });
  const metadata = await metadataResponse.json() as { url?: string; mime_type?: string; error?: { message?: string } };
  if (!metadataResponse.ok || !metadata.url) throw new Error(metadata.error?.message || "Could not load WhatsApp media metadata.");
  const audioResponse = await fetch(metadata.url, { headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` }, signal: AbortSignal.timeout(30_000) });
  if (!audioResponse.ok) throw new Error("Could not download WhatsApp voice message.");
  const buffer = Buffer.from(await audioResponse.arrayBuffer());
  const actualMime = metadata.mime_type || mimeType;
  const extension = actualMime.includes("ogg") ? "ogg" : actualMime.includes("mpeg") ? "mp3" : "audio";
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const [transcription, uploaded] = await Promise.all([
    openai.audio.transcriptions.create({ model: "gpt-4o-mini-transcribe", file: await toFile(buffer, `voice.${extension}`, { type: actualMime }), prompt: "The speaker may use Urdu, Roman Urdu, English, or code-switch between them." }),
    uploadAudio(buffer),
  ]);
  return { text: transcription.text.trim(), audioUrl: uploaded.secure_url };
}
