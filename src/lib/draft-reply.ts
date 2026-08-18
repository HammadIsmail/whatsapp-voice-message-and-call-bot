import OpenAI from "openai";
import { getMessages } from "@/lib/messages";

export async function generateReplyDraft(waId: string) {
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured.");
  const history = (await getMessages()).filter((message) => message.waId === waId).slice(-12);
  const transcript = history.map((message) => `${message.direction === "inbound" ? "Customer" : "Business"}: ${message.text}`).join("\n");
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5.6-luna",
    instructions: "You write concise WhatsApp customer-service replies for a Pakistani business. Reply naturally in Urdu script unless the customer clearly uses English. Be warm, direct, and helpful. Do not invent prices, policies, availability, promises, or business facts. If required information is missing, ask one short clarifying question. Return only the message text, with no label or quotation marks.",
    input: transcript,
    reasoning: { effort: "low" },
    text: { verbosity: "low" },
    safety_identifier: `whatsapp_${waId.replace(/\D/g, "").slice(-12)}`,
  });
  return response.output_text.trim();
}
