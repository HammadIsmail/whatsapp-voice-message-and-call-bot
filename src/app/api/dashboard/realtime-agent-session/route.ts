export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!process.env.UPLIFT_API_KEY) throw new Error("UpliftAI is not configured.");
    if (!process.env.UPLIFT_ASSISTANT_ID) throw new Error("The persistent UpliftAI assistant is not configured.");
    const { voiceId, participantName } = await request.json() as { voiceId?: string; participantName?: string };
    const assistantId = process.env.UPLIFT_ASSISTANT_ID;
    const headers = { Authorization: `Bearer ${process.env.UPLIFT_API_KEY}`, "Content-Type": "application/json" };

    // Keep the saved assistant's selected voice and one-hour TTL in sync with dashboard settings.
    const updateResponse = await fetch(`https://api.upliftai.org/v1/realtime-assistants/${assistantId}`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "Awaaz WhatsApp Voice Agent",
        config: {
          session: { ttl: 3600, roomPrefix: "awaaz-whatsapp" },
          agent: {
            instructions: "You are Awaaz, a concise Pakistani customer-service voice agent on a live WhatsApp call. Speak naturally in Urdu unless the caller uses English. Be warm and direct. Never invent business facts, prices, availability, policies, or promises. If information is missing, ask one short clarifying question. Keep every answer to one or two short spoken sentences.",
            initialGreeting: true,
            greetingInstructions: "Greet the caller warmly in Urdu and ask how you can help.",
            tools: [],
          },
          stt: { default: { provider: "groq", model: "whisper-large-v3" } },
          tts: { default: { provider: "upliftai", voiceId: voiceId || "street-vendor", outputFormat: "PCM_22050_16" } },
          llm: { default: { provider: "groq", model: "openai/gpt-oss-120b" } },
        },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!updateResponse.ok) {
      const updatePayload = await updateResponse.json().catch(() => ({})) as { message?: string; error?: string };
      throw new Error(updatePayload.message || updatePayload.error || `Could not configure UpliftAI assistant (${updateResponse.status}).`);
    }

    const response = await fetch(`https://api.upliftai.org/v1/realtime-assistants/${assistantId}/createSession`, {
      method: "POST",
      headers,
      body: JSON.stringify({ participantName: participantName || "WhatsApp caller" }),
      signal: AbortSignal.timeout(30_000),
    });
    const payload = await response.json() as { token?: string; wsUrl?: string; roomName?: string; message?: string; error?: string };
    if (!response.ok || !payload.token || !payload.wsUrl) throw new Error(payload.message || payload.error || `UpliftAI session failed (${response.status}).`);
    return Response.json({ token: payload.token, wsUrl: payload.wsUrl, roomName: payload.roomName });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not start the voice agent." }, { status: 502 });
  }
}
