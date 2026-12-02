import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSession } from "@/lib/supabase/server";

export const runtime = "nodejs";

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1, "Name cannot be empty.").max(120).optional(),
  preferred_language: z.enum(["en", "hi"]).optional(),
});

export async function GET() {
  const { user, profile, supabase } = await getAuthenticatedSession();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  return NextResponse.json({ profile });
}

export async function PATCH(request: Request) {
  const { user, supabase } = await getAuthenticatedSession();
  if (!supabase || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile update." },
      { status: 400 }
    );
  }

  // Explicitly whitelist editable user fields; never allow role/is_active from browser.
  const updates: Record<string, string> = {};
  if (parsed.data.full_name !== undefined) {
    updates.full_name = parsed.data.full_name;
  }
  if (parsed.data.preferred_language !== undefined) {
    updates.preferred_language = parsed.data.preferred_language;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields provided." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ profile: data });
}
