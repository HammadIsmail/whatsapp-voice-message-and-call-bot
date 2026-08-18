import { createHmac, timingSafeEqual } from "node:crypto";
import { generateReplyDraft } from "@/lib/draft-reply";
import { addMessage, getSettings, updateMessageContent, updateMessageStatus, type Message } from "@/lib/messages";
import { sendVoiceReply } from "@/lib/send-voice-reply";
import { transcribeWhatsAppAudio } from "@/lib/transcribe-whatsapp-audio";
import { normalizeCallStatus, saveCallUpdate } from "@/lib/whatsapp-calls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const configuredToken = process.env.VERIFY_TOKEN || process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === "subscribe" && token && token === configuredToken) {
    return new Response(challenge || "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return new Response("Forbidden", { status: 403 });
}

function validSignature(rawBody: string, signature: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  const isPlaceholder = secret ? /replace|placeholder|your[_-]/i.test(secret) : false;
  if (!secret || isPlaceholder) return true;
  if (!signature?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const received = signature.slice(7);
  if (received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(received), Buffer.from(expected));
}

async function runAutoReply(waId: string, contactName: string) {
  try {
    const settings = await getSettings();
    if (!settings.autoReply) return;
    const text = await generateReplyDraft(waId);
    await sendVoiceReply({ waId, contactName, text, voiceId: settings.autoVoiceId });
  } catch (error) {
    console.error("Automatic WhatsApp reply failed", error);
  }
}

async function processVoiceMessage(messageId: string, mediaId: string, mimeType: string | undefined, waId: string, contactName: string) {
  try {
    const result = await transcribeWhatsAppAudio(mediaId, mimeType);
    await updateMessageContent(messageId, result.text || "[Empty voice message]", result.audioUrl);
    await runAutoReply(waId, contactName);
  } catch (error) {
    console.error("Voice message transcription failed", error);
    await updateMessageContent(messageId, "[Voice message could not be transcribed]");
  }
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!validSignature(rawBody, request.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const payload = JSON.parse(rawBody) as {
    entry?: Array<{ changes?: Array<{ value?: {
      contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
      messages?: Array<{ id: string; from: string; timestamp: string; type: string; text?: { body?: string }; audio?: { id?: string; mime_type?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }>;
      statuses?: Array<{ id: string; status: string; type?: string }>;
      calls?: Array<{ id: string; event?: string; status?: string; session?: { sdp?: string; sdp_type?: string } }>;
    } }> }>;
  };

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value;
      const contact = value?.contacts?.[0];
      for (const incoming of value?.messages || []) {
        const text = incoming.text?.body || incoming.button?.text || incoming.interactive?.button_reply?.title || incoming.interactive?.list_reply?.title || (incoming.type === "audio" ? "[Transcribing voice message…]" : `[${incoming.type} message]`);
        const contactName = contact?.profile?.name || incoming.from;
        const inserted = await addMessage({
          id: incoming.id,
          waId: contact?.wa_id || incoming.from,
          contactName,
          direction: "inbound",
          type: incoming.type === "text" ? "text" : incoming.type === "audio" ? "audio" : "unknown",
          text,
          timestamp: new Date(Number(incoming.timestamp) * 1000).toISOString(),
          status: "received",
        });
        if (inserted && incoming.type === "audio" && incoming.audio?.id) {
          void processVoiceMessage(incoming.id, incoming.audio.id, incoming.audio.mime_type, contact?.wa_id || incoming.from, contactName);
        } else if (inserted) {
          void runAutoReply(contact?.wa_id || incoming.from, contactName);
        }
      }
      for (const status of value?.statuses || []) {
        const normalized = normalizeCallStatus(status.status);
        const isCallStatus = status.type === "call" || ["ringing", "accepted", "rejected", "ended", "failed"].includes(normalized);
        if (isCallStatus) await saveCallUpdate(status.id, normalized);
        else await updateMessageStatus(status.id, status.status as Message["status"]);
      }
      for (const call of value?.calls || []) {
        const status = normalizeCallStatus(call.status || call.event);
        await saveCallUpdate(call.id, status, call.session?.sdp);
      }
    }
  }
  return new Response("EVENT_RECEIVED", { status: 200 });
}
