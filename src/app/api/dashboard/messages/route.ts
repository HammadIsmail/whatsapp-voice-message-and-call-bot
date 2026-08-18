import { getMessages } from "@/lib/messages";

export async function GET() {
  const messages = (await getMessages()).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  return Response.json({ messages });
}
