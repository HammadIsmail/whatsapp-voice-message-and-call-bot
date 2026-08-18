import { sendVoiceReply } from "@/lib/send-voice-reply";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { waId, text, voiceId } = (await request.json()) as { waId?: string; text?: string; voiceId?: string };
    const cleanText = text?.trim() || "";
    if (!waId || !cleanText || cleanText.length > 500 || !voiceId || !/^(?:[a-z0-9-]{2,50}|v_[a-z0-9]{8})$/.test(voiceId)) return Response.json({ error: "Invalid reply." }, { status: 400 });
    return Response.json({ sent: true, ...(await sendVoiceReply({ waId, text: cleanText, voiceId })) });
  } catch (error) {
    console.error("WhatsApp voice reply error", error);
    return Response.json({ error: error instanceof Error ? error.message : "Could not send voice reply." }, { status: 502 });
  }
}
