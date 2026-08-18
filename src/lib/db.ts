import postgres from "postgres";

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not configured. Database routes will fail until it is added to .env.local.");
}

export const sql = postgres(process.env.DATABASE_URL || "postgresql://invalid:invalid@localhost:5432/invalid", {
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
  ssl: "require",
});

let schemaPromise: Promise<void> | null = null;

export function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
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
      await sql`ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_type_check`;
      await sql`ALTER TABLE messages ADD CONSTRAINT messages_type_check CHECK (type IN ('text', 'audio', 'image', 'video', 'unknown'))`;
      await sql`
        CREATE TABLE IF NOT EXISTS app_settings (
          id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
          auto_reply BOOLEAN NOT NULL DEFAULT FALSE,
          auto_voice_id TEXT NOT NULL DEFAULT 'street-vendor',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`INSERT INTO app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
      await sql`
        CREATE TABLE IF NOT EXISTS voice_previews (
          voice_id TEXT PRIMARY KEY,
          audio_url TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS call_sessions (
          call_id TEXT PRIMARY KEY,
          wa_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'connecting',
          answer_sdp TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}
