import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    services: {
      supabase: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
      huggingface: Boolean(process.env.HUGGINGFACE_API_TOKEN),
      gemini: Boolean(process.env.GEMINI_API_KEY),
      factCheck: Boolean(process.env.FACT_CHECK_API_KEY),
    },
  });
}
