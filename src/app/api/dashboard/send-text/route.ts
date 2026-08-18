import { sendTextMessage } from "@/lib/send-whatsapp-message";

export async function POST(request: Request) {
  try {
    const { waId, text } = (await request.json()) as { waId?: string; text?: string };
    const clean = text?.trim() || "";
    if (!waId || !clean || clean.length > 4096) return Response.json({ error: "Invalid message." }, { status: 400 });
    return Response.json({ sent: true, ...(await sendTextMessage(waId, clean)) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not send message." }, { status: 502 });
  }
}
