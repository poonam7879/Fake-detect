import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/supabase/server";
import { feedbackSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("user_feedback")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ feedback: data ?? [] });
}

export async function POST(request: Request) {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Please sign in to submit feedback." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback submission." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("user_feedback")
    .insert({
      user_id: user.id,
      analysis_id: parsed.data.analysisId ?? null,
      rating: parsed.data.rating,
      category: parsed.data.category,
      comment: parsed.data.comment,
      status: "new",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ feedback: data }, { status: 201 });
}
