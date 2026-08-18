import { endCall, getCall, startCall } from "@/lib/whatsapp-calls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const callId = new URL(request.url).searchParams.get("callId");
  if (!callId) return Response.json({ error: "Call ID is required." }, { status: 400 });
  return Response.json({ call: await getCall(callId) });
}

export async function POST(request: Request) {
  try {
    const { waId, sdp } = await request.json() as { waId?: string; sdp?: string };
    if (!waId || !sdp) return Response.json({ error: "Contact and call offer are required." }, { status: 400 });
    return Response.json({ callId: await startCall(waId, sdp) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not start the call." }, { status: 502 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { callId } = await request.json() as { callId?: string };
    if (!callId) return Response.json({ error: "Call ID is required." }, { status: 400 });
    await endCall(callId);
    return Response.json({ ended: true });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not end the call." }, { status: 502 });
  }
}
