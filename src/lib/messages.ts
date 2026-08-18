import { ensureSchema, sql } from "@/lib/db";

export type Message = {
  id: string;
  waId: string;
  contactName: string;
  direction: "inbound" | "outbound";
  type: "text" | "audio" | "image" | "video" | "unknown";
  text: string;
  timestamp: string;
  status: "received" | "draft" | "sent" | "delivered" | "read" | "failed";
  audioUrl?: string;
  voiceId?: string;
};

type MessageRow = {
  id: string; wa_id: string; contact_name: string; direction: Message["direction"];
  type: Message["type"]; text: string; created_at: Date | string; status: Message["status"];
  audio_url: string | null; voice_id: string | null;
};

function mapMessage(row: MessageRow): Message {
  return { id: row.id, waId: row.wa_id, contactName: row.contact_name, direction: row.direction, type: row.type, text: row.text, timestamp: new Date(row.created_at).toISOString(), status: row.status, audioUrl: row.audio_url || undefined, voiceId: row.voice_id || undefined };
}

export async function getMessages() {
  await ensureSchema();
  const rows = await sql<MessageRow[]>`SELECT * FROM messages ORDER BY created_at ASC`;
  return rows.map(mapMessage);
}

export async function addMessage(message: Message) {
  await ensureSchema();
  const inserted = await sql<{ id: string }[]>`
    INSERT INTO messages (id, wa_id, contact_name, direction, type, text, created_at, status, audio_url, voice_id)
    VALUES (${message.id}, ${message.waId}, ${message.contactName}, ${message.direction}, ${message.type}, ${message.text}, ${message.timestamp}, ${message.status}, ${message.audioUrl || null}, ${message.voiceId || null})
    ON CONFLICT (id) DO NOTHING RETURNING id
  `;
  return inserted.length > 0;
}

export async function updateMessageStatus(id: string, status: Message["status"]) {
  await ensureSchema();
  await sql`UPDATE messages SET status = ${status} WHERE id = ${id}`;
}

export async function updateMessageContent(id: string, text: string, audioUrl?: string) {
  await ensureSchema();
  await sql`UPDATE messages SET text = ${text}, audio_url = ${audioUrl || null} WHERE id = ${id}`;
}

export async function getSettings() {
  await ensureSchema();
  const [settings] = await sql<{ auto_reply: boolean; auto_voice_id: string }[]>`SELECT auto_reply, auto_voice_id FROM app_settings WHERE id = 1`;
  return { autoReply: settings.auto_reply, autoVoiceId: settings.auto_voice_id };
}

export async function updateSettings(autoReply: boolean, autoVoiceId: string) {
  await ensureSchema();
  const [settings] = await sql<{ auto_reply: boolean; auto_voice_id: string }[]>`
    UPDATE app_settings SET auto_reply = ${autoReply}, auto_voice_id = ${autoVoiceId}, updated_at = NOW()
    WHERE id = 1 RETURNING auto_reply, auto_voice_id
  `;
  return { autoReply: settings.auto_reply, autoVoiceId: settings.auto_voice_id };
}

export async function getVoicePreview(voiceId: string) {
  await ensureSchema();
  const [preview] = await sql<{ audio_url: string }[]>`SELECT audio_url FROM voice_previews WHERE voice_id = ${voiceId}`;
  return preview?.audio_url || null;
}

export async function getVoicePreviews() {
  await ensureSchema();
  const rows = await sql<{ voice_id: string; audio_url: string }[]>`SELECT voice_id, audio_url FROM voice_previews`;
  return Object.fromEntries(rows.map((row) => [row.voice_id, row.audio_url]));
}

export async function saveVoicePreview(voiceId: string, audioUrl: string) {
  await ensureSchema();
  await sql`INSERT INTO voice_previews (voice_id, audio_url) VALUES (${voiceId}, ${audioUrl}) ON CONFLICT (voice_id) DO UPDATE SET audio_url = EXCLUDED.audio_url`;
  return audioUrl;
}
