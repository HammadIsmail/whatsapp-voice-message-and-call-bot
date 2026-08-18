import { uploadAudio } from "@/lib/cloudinary-audio";
import { getVoicePreview, getVoicePreviews, saveVoicePreview } from "@/lib/messages";

export const runtime = "nodejs";
const previewText = "السلام علیکم، یہ میری آواز کا ایک مختصر نمونہ ہے۔";

export async function GET() {
  try { return Response.json({ previews: await getVoicePreviews() }); }
  catch { return Response.json({ previews: {} }); }
}

export async function POST(request: Request) {
  try {
    const { voiceId } = (await request.json()) as { voiceId?: string };
    if (!voiceId || !/^(?:[a-z0-9-]{2,50}|v_[a-z0-9]{8})$/.test(voiceId)) return Response.json({ error: "Invalid voice." }, { status: 400 });
    const cached = await getVoicePreview(voiceId);
    if (cached) return Response.json({ audioUrl: cached, cached: true });
    if (!process.env.UPLIFT_API_KEY) return Response.json({ error: "UPLIFT_API_KEY is not configured." }, { status: 500 });
    const synthesis = await fetch("https://api.upliftai.org/v1/synthesis/text-to-speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.UPLIFT_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ voiceId, text: previewText, outputFormat: "MP3_22050_128" }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!synthesis.ok) throw new Error(`Uplift returned ${synthesis.status}`);
    const uploaded = await uploadAudio(Buffer.from(await synthesis.arrayBuffer()));
    return Response.json({ audioUrl: await saveVoicePreview(voiceId, uploaded.secure_url), cached: false });
  } catch (error) {
    console.error("Voice preview error", error);
    return Response.json({ error: "Could not create voice preview." }, { status: 502 });
  }
}
