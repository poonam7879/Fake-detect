import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const queryText = searchParams.get("q")?.trim() || "";
  const prediction = searchParams.get("prediction")?.trim() || "";
  const sort = searchParams.get("sort") === "oldest" ? "oldest" : "newest";
  const savedOnly = searchParams.get("saved") === "true";

  let query = supabase
    .from("news_analysis")
    .select("*, fact_check_sources(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: sort === "oldest" });

  if (prediction && prediction !== "all") {
    query = query.eq("prediction", prediction);
  }
  if (savedOnly) {
    query = query.eq("is_saved", true);
  }
  if (queryText) {
    const safeLike = queryText.replace(/[%_]/g, "");
    query = query.or(`headline.ilike.%${safeLike}%,news_text.ilike.%${safeLike}%`);
  }

  const { data, error } = await query.limit(100);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [] });
}

export async function PATCH(request: Request) {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    id?: string;
    is_saved?: boolean;
  } | null;

  if (!body?.id || typeof body.is_saved !== "boolean") {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("news_analysis")
    .update({ is_saved: body.is_saved })
    .eq("id", body.id)
    .eq("user_id", user.id)
    .select("id, is_saved")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing analysis id." }, { status: 400 });
  }

  const { error } = await supabase
    .from("news_analysis")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
