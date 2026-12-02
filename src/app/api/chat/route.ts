import { NextResponse } from "next/server";
import { chatRequestSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateChatbotReply } from "@/lib/ai/gemini";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const rate = checkRateLimit(`chat:${clientIp}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid chat message." },
      { status: 400 }
    );
  }

  const result = await generateChatbotReply({
    message: parsed.data.message,
    locale: parsed.data.locale,
    history: parsed.data.history,
  });

  return NextResponse.json(result, { status: result.available ? 200 : 503 });
}
