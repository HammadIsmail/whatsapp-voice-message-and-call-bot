import { sendMediaMessage } from "@/lib/send-whatsapp-message";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const waId = String(form.get("waId") || "");
    const caption = String(form.get("caption") || "").slice(0, 1024);
    const files = form.getAll("files").filter((file): file is File => file instanceof File);
    if (!waId || !files.length || files.length > 10 || files.some((file) => file.size === 0 || file.size > 16 * 1024 * 1024)) return Response.json({ error: "Choose up to 10 files, each no larger than 16 MB." }, { status: 400 });
    const sent = [];
    for (const [index, file] of files.entries()) {
      const type = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : null;
      if (!type) return Response.json({ error: "Only images, videos, and audio are supported." }, { status: 400 });
      sent.push(await sendMediaMessage({ waId, file, type, caption: index === 0 ? caption : undefined }));
    }
    return Response.json({ sent: true, media: sent });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not send media." }, { status: 502 });
  }
}
