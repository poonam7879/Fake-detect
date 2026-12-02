import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminUpdateFeedbackSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = adminUpdateFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback update." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("user_feedback")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes || null,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ feedback: data });
}
