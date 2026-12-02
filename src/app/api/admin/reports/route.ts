import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminUpdateReportSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = adminUpdateReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid report update." },
      { status: 400 }
    );
  }

  const { data, error } = await auth.db
    .from("reported_news")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes || null,
      reviewed_by: auth.user.id,
    })
    .eq("id", parsed.data.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (data?.user_id) {
    await auth.db.from("notifications").insert({
      user_id: data.user_id,
      title: "Reported News Status Updated",
      message: `Your report "${String(data.news_headline).slice(0, 60)}" was marked as "${parsed.data.status.replace("_", " ")}".`,
      type: parsed.data.status === "verified_fake" ? "warning" : "info",
      link: "/dashboard",
    });
  }

  return NextResponse.json({ report: data });
}
