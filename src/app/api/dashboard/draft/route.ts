import { generateReplyDraft } from "@/lib/draft-reply";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { waId } = (await request.json()) as { waId?: string };
    if (!waId) return Response.json({ error: "Conversation is required." }, { status: 400 });
    return Response.json({ draft: await generateReplyDraft(waId) });
  } catch (error) {
    console.error("OpenAI draft error", error);
    return Response.json({ error: error instanceof Error ? error.message : "Could not generate a reply draft." }, { status: 502 });
  }
}
