import { ensureSchema, sql } from "@/lib/db";

function config() {
  const phoneNumberId = process.env.PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!process.env.WHATSAPP_TOKEN || !phoneNumberId) throw new Error("Calling is not configured.");
  return { phoneNumberId, token: process.env.WHATSAPP_TOKEN };
}

async function callGraph(body: Record<string, unknown>) {
  const { phoneNumberId, token } = config();
  const response = await fetch(`https://graph.facebook.com/v26.0/${phoneNumberId}/calls`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await response.text();
  let result: { calls?: Array<{ id: string }>; id?: string; error?: { message?: string; code?: number; error_subcode?: number } } = {};
  try { result = raw ? JSON.parse(raw) : {}; } catch { /* Meta occasionally returns an HTML proxy error. */ }
  if (!response.ok) {
    const error = new Error(result.error?.message || `WhatsApp call request failed (${response.status}).`);
    Object.assign(error, { code: result.error?.code, subcode: result.error?.error_subcode, status: response.status });
    throw error;
  }
  return result;
}

export async function startCall(waId: string, sdp: string) {
  const result = await callGraph({ to: waId, action: "connect", session: { sdp_type: "offer", sdp } });
  const callId = result.calls?.[0]?.id || result.id;
  if (!callId) throw new Error("The call did not return an ID.");
  await ensureSchema();
  await sql`INSERT INTO call_sessions (call_id, wa_id) VALUES (${callId}, ${waId}) ON CONFLICT (call_id) DO NOTHING`;
  return callId;
}

export async function endCall(callId: string) {
  try {
    await callGraph({ call_id: callId, action: "terminate" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    // Ending is idempotent: Meta may report a call that the recipient already ended as missing/finished.
    if (!/already|ended|terminated|not found|does not exist|invalid call/i.test(message)) throw error;
  }
  await saveCallUpdate(callId, "ended");
}

export function normalizeCallStatus(value?: string) {
  const status = (value || "connecting").trim().toLowerCase().replace(/^call[_-]/, "");
  if (["terminate", "terminated", "completed", "complete", "hangup", "hung_up"].includes(status)) return "ended";
  if (["reject", "rejected", "declined"].includes(status)) return "rejected";
  if (["accept", "accepted", "answer", "answered"].includes(status)) return "accepted";
  return status;
}

export async function saveCallUpdate(callId: string, status: string, answerSdp?: string) {
  await ensureSchema();
  await sql`
    INSERT INTO call_sessions (call_id, wa_id, status, answer_sdp) VALUES (${callId}, '', ${status}, ${answerSdp || null})
    ON CONFLICT (call_id) DO UPDATE SET status = EXCLUDED.status,
      answer_sdp = COALESCE(EXCLUDED.answer_sdp, call_sessions.answer_sdp), updated_at = NOW()
  `;
}

export async function getCall(callId: string) {
  await ensureSchema();
  const [row] = await sql<{ call_id: string; status: string; answer_sdp: string | null }[]>`
    SELECT call_id, status, answer_sdp FROM call_sessions WHERE call_id = ${callId}
  `;
  return row ? { callId: row.call_id, status: row.status, answerSdp: row.answer_sdp } : null;
}
