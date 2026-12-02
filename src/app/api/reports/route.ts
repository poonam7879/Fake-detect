import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/supabase/server";
import { reportNewsSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function GET() {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("reported_news")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reports: data ?? [] });
}

export async function POST(request: Request) {
  const rate = checkRateLimit(`report:${getClientIp(request.headers)}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many reports submitted. Please wait." }, { status: 429 });
  }

  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Please sign in to submit a suspicious news report." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = reportNewsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report fields." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("reported_news")
    .insert({
      user_id: user.id,
      analysis_id: parsed.data.analysisId ?? null,
      news_headline: parsed.data.newsHeadline,
      news_url: parsed.data.newsUrl || null,
      reason: parsed.data.reason,
      description: parsed.data.description,
      supporting_evidence: parsed.data.supportingEvidence || null,
      status: "pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("notifications").insert({
    user_id: user.id,
    title: "Report Received",
    message: `Your report for "${parsed.data.newsHeadline.slice(0, 80)}" is queued for administrator review.`,
    type: "info",
    link: "/dashboard",
  });

  return NextResponse.json({ report: data }, { status: 201 });
}
