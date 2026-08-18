import { getSettings, updateSettings } from "@/lib/messages";

export async function GET() {
  try {
    return Response.json(await getSettings());
  } catch (error) {
    console.error("Settings read error", error);
    return Response.json({ error: "Could not load settings." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { autoReply, autoVoiceId } = (await request.json()) as { autoReply?: unknown; autoVoiceId?: unknown };
    if (typeof autoReply !== "boolean" || typeof autoVoiceId !== "string" || !/^(?:[a-z0-9-]{2,50}|v_[a-z0-9]{8})$/.test(autoVoiceId)) return Response.json({ error: "Invalid settings." }, { status: 400 });
    return Response.json(await updateSettings(autoReply, autoVoiceId));
  } catch (error) {
    console.error("Settings update error", error);
    return Response.json({ error: "Could not update settings." }, { status: 500 });
  }
}
