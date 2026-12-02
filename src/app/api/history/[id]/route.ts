import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { user, profile, supabase } = await getAuthenticatedSession();

  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let query = supabase
    .from("news_analysis")
    .select("*, fact_check_sources(*)")
    .eq("id", id);

  if (profile?.role !== "admin") {
    query = query.eq("user_id", user.id);
  }

  const { data, error } = await query.single();
  if (error || !data) {
    return NextResponse.json({ error: "Analysis record not found." }, { status: 404 });
  }

  return NextResponse.json({ item: data });
}
