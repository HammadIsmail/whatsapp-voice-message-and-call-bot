import OpenAI, { toFile } from "openai";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    if (!process.env.OPENAI_API_KEY || !process.env.UPLIFT_API_KEY) throw new Error("Voice agent is not configured.");
    const form = await request.formData();
    const audio = form.get("audio");
    const voiceId = String(form.get("voiceId") || "street-vendor");
    if (!(audio instanceof File) || !audio.size) return Response.json({ skip: true });
    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const transcription = await openai.audio.transcriptions.create({ model: "gpt-4o-mini-transcribe", file: await toFile(Buffer.from(await audio.arrayBuffer()), "call.webm", { type: audio.type || "audio/webm" }), prompt: "Urdu, Roman Urdu, or English customer conversation." }).catch(() => null);
    if (!transcription) return Response.json({ skip: true });
    const heard = transcription.text.trim();
    if (!heard) return Response.json({ skip: true });
    const answer = await openai.responses.create({ model: process.env.CALL_AGENT_MODEL || "gpt-4.1-mini", instructions: "You are a concise Pakistani customer-service voice agent on a live phone call. Reply naturally in Urdu unless the caller uses English. For greetings, greet the caller and ask how you can help. Ask one short question when information is missing. Never invent business facts. Output only one or two short spoken sentences.", input: heard, max_output_tokens: 80 });
    const reply = answer.output_text.trim();
    const speech = await fetch("https://api.upliftai.org/v1/synthesis/text-to-speech", { method: "POST", headers: { Authorization: `Bearer ${process.env.UPLIFT_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ voiceId, text: reply, outputFormat: "MP3_22050_128" }), signal: AbortSignal.timeout(45_000) });
    if (!speech.ok) throw new Error("Could not create the agent voice.");
    return Response.json({ heard, reply, audio: Buffer.from(await speech.arrayBuffer()).toString("base64") });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Voice agent failed." }, { status: 502 });
  }
}
