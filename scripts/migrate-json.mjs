import { readFile } from "node:fs/promises";
import postgres from "postgres";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
const sql = postgres(process.env.DATABASE_URL, { ssl: "require", prepare: false, max: 1 });

await sql`
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    wa_id TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    type TEXT NOT NULL CHECK (type IN ('text', 'audio', 'unknown')),
    text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL,
    audio_url TEXT,
    voice_id TEXT
  )
`;
await sql`CREATE INDEX IF NOT EXISTS messages_wa_id_created_at_idx ON messages (wa_id, created_at)`;
await sql`
  CREATE TABLE IF NOT EXISTS app_settings (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    auto_reply BOOLEAN NOT NULL DEFAULT FALSE,
    auto_voice_id TEXT NOT NULL DEFAULT 'street-vendor',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
`;
await sql`INSERT INTO app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;

let messages = [];
try { messages = JSON.parse(await readFile(new URL("../data/messages.json", import.meta.url), "utf8")); } catch {}
for (const message of messages) {
  if (message.demo) continue;
  await sql`
    INSERT INTO messages (id, wa_id, contact_name, direction, type, text, created_at, status, audio_url, voice_id)
    VALUES (${message.id}, ${message.waId}, ${message.contactName}, ${message.direction}, ${message.type}, ${message.text}, ${message.timestamp}, ${message.status}, ${message.audioUrl || null}, ${message.voiceId || null})
    ON CONFLICT (id) DO NOTHING
  `;
}
console.log(`Database ready; processed ${messages.filter((message) => !message.demo).length} local message(s).`);
await sql.end();
