import { sendCallPermissionRequest } from "@/lib/send-whatsapp-message";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { waId } = await request.json() as { waId?: string };
    if (!waId) return Response.json({ error: "Contact is required." }, { status: 400 });
    return Response.json({ sent: true, messageId: await sendCallPermissionRequest(waId) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not request call permission." }, { status: 502 });
  }
}
