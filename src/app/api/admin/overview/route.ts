import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) return auth.response;

  const { db } = auth;

  const [
    usersRes,
    analysesRes,
    reportsRes,
    feedbackRes,
    settingsRes,
  ] = await Promise.all([
    db.from("profiles").select("*").order("created_at", { ascending: false }).limit(200),
    db
      .from("news_analysis")
      .select("id, user_id, headline, prediction, model_confidence, risk_indicator, category, detected_language, created_at")
      .order("created_at", { ascending: false })
      .limit(300),
    db.from("reported_news").select("*").order("created_at", { ascending: false }).limit(150),
    db.from("user_feedback").select("*").order("created_at", { ascending: false }).limit(150),
    db.from("platform_settings").select("*").order("key", { ascending: true }),
  ]);

  const users = usersRes.data ?? [];
  const analyses = analysesRes.data ?? [];
  const reports = reportsRes.data ?? [];
  const feedback = feedbackRes.data ?? [];
  const settings = settingsRes.data ?? [];

  const counts = {
    totalUsers: users.length,
    totalAnalyses: analyses.length,
    likelyCredible: analyses.filter((a) => a.prediction === "Likely Credible").length,
    potentiallyFake: analyses.filter((a) => a.prediction === "Potentially Fake").length,
    potentiallyMisleading: analyses.filter((a) => a.prediction === "Potentially Misleading").length,
    unverified: analyses.filter((a) => a.prediction === "Unverified").length,
    pendingReports: reports.filter((r) => r.status === "pending" || r.status === "under_review").length,
    newFeedback: feedback.filter((f) => f.status === "new").length,
  };

  // Build last 14 days daily stats
  const dayMap = new Map<string, { date: string; total: number; fake: number; credible: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayMap.set(key, {
      date: key.slice(5),
      total: 0,
      fake: 0,
      credible: 0,
    });
  }

  for (const item of analyses) {
    const key = String(item.created_at).slice(0, 10);
    const entry = dayMap.get(key);
    if (entry) {
      entry.total += 1;
      if (item.prediction === "Potentially Fake" || item.prediction === "Potentially Misleading") {
        entry.fake += 1;
      } else if (item.prediction === "Likely Credible") {
        entry.credible += 1;
      }
    }
  }

  const emailMap = new Map<string, string>();
  for (const u of users) {
    emailMap.set(u.id, u.email);
  }

  return NextResponse.json({
    counts,
    dailyStats: Array.from(dayMap.values()),
    users,
    analyses: analyses.map((a) => ({
      ...a,
      user_email: emailMap.get(a.user_id) || "Unknown",
    })),
    reports: reports.map((r) => ({
      ...r,
      reporter_email: r.user_id ? emailMap.get(r.user_id) || "Unknown" : "Anonymous",
    })),
    feedback: feedback.map((f) => ({
      ...f,
      user_email: f.user_id ? emailMap.get(f.user_id) || "Unknown" : "Anonymous",
    })),
    settings,
  });
}
