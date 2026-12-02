import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminUpdateUserSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = adminUpdateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid user update." },
      { status: 400 }
    );
  }

  if (parsed.data.userId === auth.user.id) {
    if (parsed.data.role === "user" || parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Administrators cannot demote or deactivate their own active account." },
        { status: 400 }
      );
    }
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.isActive !== undefined) updates.is_active = parsed.data.isActive;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No updates specified." }, { status: 400 });
  }

  const { data, error } = await auth.db
    .from("profiles")
    .update(updates)
    .eq("id", parsed.data.userId)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ user: data });
}
