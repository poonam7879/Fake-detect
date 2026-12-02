"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Search,
  Trash2,
  ExternalLink,
  Bookmark,
  Plus,
  Bell,
  User as UserIcon,
  Flag,
  MessageSquare,
  Loader2,
  CheckCheck,
  FileSearch,
  CheckCircle2,
  AlertOctagon,
  HelpCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";
import type { NotificationItem, ReportedNewsItem } from "@/types";
import { ReportNewsModal } from "@/components/analysis/ReportNewsModal";

interface HistoryItem {
  id: string;
  headline: string | null;
  news_text: string;
  source_url: string | null;
  category: string;
  prediction: "Likely Credible" | "Potentially Fake" | "Potentially Misleading" | "Unverified";
  model_confidence: number;
  risk_indicator: string;
  ai_explanation: string;
  is_saved: boolean;
  created_at: string;
}

type DashboardTab = "overview" | "history" | "saved" | "reports" | "profile";

const PIE_COLORS = ["#2563EB", "#7C3AED", "#10B981", "#F59E0B", "#EF4444", "#0F2744"];

export default function UserDashboardPage() {
  const { locale, user, profile, authLoading, setLocale, refreshSession, showToast } = useApp();
  const dict = getDictionary(locale);

  const [tab, setTab] = useState<DashboardTab>("overview");
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [reports, setReports] = useState<ReportedNewsItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [predictionFilter, setPredictionFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");

  const [reportModalOpen, setReportModalOpen] = useState(false);

  // Profile & Feedback state
  const [fullName, setFullName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] = useState("Analysis Accuracy");
  const [fbComment, setFbComment] = useState("");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  useEffect(() => {
    if (profile?.full_name) {
      setFullName(profile.full_name);
    }
  }, [profile]);

  const fetchDashboardData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [histRes, repRes, notifRes] = await Promise.all([
        fetch("/api/history"),
        fetch("/api/reports"),
        fetch("/api/notifications"),
      ]);

      if (histRes.ok) {
        const d = (await histRes.json()) as { items?: HistoryItem[] };
        setItems(d.items ?? []);
      }
      if (repRes.ok) {
        const d = (await repRes.json()) as { reports?: ReportedNewsItem[] };
        setReports(d.reports ?? []);
      }
      if (notifRes.ok) {
        const d = (await notifRes.json()) as { notifications?: NotificationItem[] };
        setNotifications(d.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && user) {
      fetchDashboardData();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, fetchDashboardData]);

  const stats = useMemo(() => {
    return {
      total: items.length,
      credible: items.filter((i) => i.prediction === "Likely Credible").length,
      fake: items.filter(
        (i) => i.prediction === "Potentially Fake" || i.prediction === "Potentially Misleading"
      ).length,
      unverified: items.filter((i) => i.prediction === "Unverified").length,
    };
  }, [items]);

  const weeklyData = useMemo(() => {
    const days: Array<{ day: string; key: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        key,
        count: 0,
      });
    }
    for (const item of items) {
      const key = String(item.created_at).slice(0, 10);
      const found = days.find((d) => d.key === key);
      if (found) found.count += 1;
    }
    return days;
  }, [items]);

  const categoryData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const cat = item.category || "General";
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items
      .filter((item) => {
        if (tab === "saved" && !item.is_saved) return false;
        if (predictionFilter !== "all" && item.prediction !== predictionFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchHeadline = (item.headline || "").toLowerCase().includes(q);
          const matchText = item.news_text.toLowerCase().includes(q);
          if (!matchHeadline && !matchText) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sortOrder === "oldest" ? diff : -diff;
      });
  }, [items, tab, predictionFilter, searchQuery, sortOrder]);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/history?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      showToast("Analysis deleted from history.", "info");
    } else {
      showToast("Failed to delete analysis.", "error");
    }
  };

  const handleToggleSave = async (id: string, current: boolean) => {
    const res = await fetch("/api/history", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, is_saved: !current }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, is_saved: !current } : i)));
      showToast(!current ? "Saved to bookmarks." : "Removed from bookmarks.", "success");
    }
  };

  const handleMarkAllRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, preferred_language: locale }),
      });
      if (!res.ok) throw new Error("Failed");
      await refreshSession();
      showToast("Profile updated successfully.", "success");
    } catch {
      showToast("Could not update profile.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingFeedback(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: fbRating,
          category: fbCategory,
          comment: fbComment,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast(data.error || "Could not submit feedback.", "error");
        return;
      }
      setFbComment("");
      showToast("Thank you for your feedback!", "success");
    } finally {
      setSubmittingFeedback(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-electric-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold text-navy-900">Sign In Required</h1>
        <p className="mt-2 text-sm text-slate-600">
          Please sign in to access your verification dashboard and saved history.
        </p>
        <Link
          href="/login?redirectTo=/dashboard"
          className="mt-6 inline-block rounded-xl bg-electric-600 px-6 py-3 text-sm font-bold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">{dict.dashboard.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{dict.dashboard.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition"
          >
            <Flag className="h-4 w-4" />
            Report News
          </button>
          <Link
            href="/analyze"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-navy-900 to-electric-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition"
          >
            <Plus className="h-4 w-4" />
            Analyze News
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {dict.dashboard.totalAnalyzed}
            </span>
            <FileSearch className="h-5 w-5 text-electric-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-navy-900">{stats.total}</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {dict.dashboard.likelyCredible}
            </span>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-emerald-900">{stats.credible}</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              {dict.dashboard.potentiallyFake}
            </span>
            <AlertOctagon className="h-5 w-5 text-rose-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-rose-900">{stats.fake}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {dict.dashboard.unverified}
            </span>
            <HelpCircle className="h-5 w-5 text-accent-600" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-navy-900">{stats.unverified}</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "overview", label: "Overview & Charts" },
            { id: "history", label: `${dict.dashboard.analysisHistory} (${items.length})` },
            { id: "saved", label: `${dict.dashboard.savedReports} (${items.filter((i) => i.is_saved).length})` },
            { id: "reports", label: `Reports & Alerts (${unreadCount})` },
            { id: "profile", label: dict.dashboard.profile },
          ] as Array<{ id: DashboardTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-navy-900 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {tab === "overview" && (
        <div className="mt-6 space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Weekly Activity Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
              <h2 className="text-base font-bold text-navy-900">{dict.dashboard.weeklyActivity}</h2>
              <p className="text-xs text-slate-500">Articles verified over the last 7 days</p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Analyses" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* News Categories Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
              <h2 className="text-base font-bold text-navy-900">{dict.dashboard.newsCategories}</h2>
              <p className="text-xs text-slate-500">Topic distribution of your analyses</p>
              {categoryData.length > 0 ? (
                <div className="mt-4 h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={4}
                      >
                        {categoryData.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  No category data yet.
                </div>
              )}
            </div>
          </div>

          {/* Recent Analyses */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">{dict.dashboard.recentAnalyses}</h2>
              <button
                type="button"
                onClick={() => setTab("history")}
                className="text-xs font-semibold text-electric-600 hover:underline"
              >
                View All History
              </button>
            </div>
            {items.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">{dict.dashboard.noHistory}</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {items.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/analyze/${item.id}`}
                        className="block truncate text-sm font-bold text-navy-900 hover:text-electric-600"
                      >
                        {item.headline || item.news_text.slice(0, 90)}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(item.created_at).toLocaleString()} • {item.category} • Model
                        Confidence: {Number(item.model_confidence).toFixed(1)}%
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        item.prediction === "Likely Credible"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.prediction === "Potentially Fake"
                          ? "bg-rose-100 text-rose-800"
                          : item.prediction === "Potentially Misleading"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {item.prediction}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History & Saved Reports Tabs */}
      {(tab === "history" || tab === "saved") && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={dict.dashboard.searchPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm outline-none focus:border-electric-500 focus:bg-white"
              />
            </div>

            <select
              value={predictionFilter}
              onChange={(e) => setPredictionFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-electric-500"
            >
              <option value="all">{dict.dashboard.allPredictions}</option>
              <option value="Likely Credible">Likely Credible</option>
              <option value="Potentially Fake">Potentially Fake</option>
              <option value="Potentially Misleading">Potentially Misleading</option>
              <option value="Unverified">Unverified</option>
            </select>

            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "newest" | "oldest")}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-electric-500"
            >
              <option value="newest">{dict.dashboard.sortNewest}</option>
              <option value="oldest">{dict.dashboard.sortOldest}</option>
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              {tab === "saved"
                ? "No saved reports yet. Click Save Report on any analysis to bookmark it."
                : dict.dashboard.noHistory}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          item.prediction === "Likely Credible"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.prediction === "Potentially Fake"
                            ? "bg-rose-100 text-rose-800"
                            : item.prediction === "Potentially Misleading"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-800"
                        }`}
                      >
                        {item.prediction}
                      </span>
                      <span className="text-xs font-semibold text-slate-500">
                        Confidence: {Number(item.model_confidence).toFixed(1)}%
                      </span>
                      <span className="text-xs text-slate-400">
                        • {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="mt-2 truncate text-base font-bold text-navy-900">
                      {item.headline || item.news_text.slice(0, 110)}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.ai_explanation}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleSave(item.id, item.is_saved)}
                      className={`rounded-xl border p-2 transition ${
                        item.is_saved
                          ? "border-electric-300 bg-electric-50 text-electric-600"
                          : "border-slate-200 text-slate-500 hover:bg-slate-50"
                      }`}
                      title={item.is_saved ? "Unsave" : "Save Report"}
                    >
                      <Bookmark className={`h-4 w-4 ${item.is_saved ? "fill-electric-600" : ""}`} />
                    </button>
                    <Link
                      href={`/analyze/${item.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50"
                    >
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      title="Delete Analysis"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reports & Notifications Tab */}
      {tab === "reports" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Submitted Reports */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-navy-900">Your Reported News</h2>
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="text-xs font-semibold text-electric-600 hover:underline"
              >
                + New Report
              </button>
            </div>
            {reports.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">You have not reported any articles yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {reports.map((r) => (
                  <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase text-electric-700">
                        {r.status.replace("_", " ")}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(r.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-navy-900">{r.news_headline}</p>
                    <p className="mt-1 text-xs text-slate-600">{r.reason}</p>
                    {r.admin_notes && (
                      <p className="mt-2 rounded-lg bg-white p-2 text-xs text-slate-700 border border-slate-200">
                        <strong>Admin Note:</strong> {r.admin_notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-electric-600" />
                <h2 className="text-base font-bold text-navy-900">{dict.dashboard.notifications}</h2>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-electric-600 hover:underline"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No notifications yet.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3.5 ${
                      n.is_read
                        ? "border-slate-200 bg-white"
                        : "border-electric-200 bg-electric-50/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-navy-900">{n.title}</p>
                      <span className="text-[11px] text-slate-400">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Profile & Feedback Tab */}
      {tab === "profile" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <UserIcon className="h-5 w-5 text-electric-600" />
              <h2 className="text-base font-bold text-navy-900">Account Profile</h2>
            </div>
            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Email
                </label>
                <input
                  type="text"
                  disabled
                  value={user.email || ""}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm text-slate-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Role
                </label>
                <input
                  type="text"
                  disabled
                  value={(profile?.role || "user").toUpperCase()}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm font-semibold text-navy-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-electric-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Preferred Interface &amp; Explanation Language
                </label>
                <select
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as "en" | "hi")}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-electric-500"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi (हिंदी)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="h-5 w-5 text-accent-600" />
              <h2 className="text-base font-bold text-navy-900">Submit Platform Feedback</h2>
            </div>
            <form onSubmit={handleSubmitFeedback} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Rating (1-5)
                  </label>
                  <select
                    value={fbRating}
                    onChange={(e) => setFbRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5 Stars
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Topic
                  </label>
                  <select
                    value={fbCategory}
                    onChange={(e) => setFbCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <option value="Analysis Accuracy">Analysis Accuracy</option>
                    <option value="Fact-Checking">Fact-Checking</option>
                    <option value="Hindi Support">Hindi Support</option>
                    <option value="UI & Experience">UI &amp; Experience</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Feedback Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder="Share suggestions to improve TruthGuard AI..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-electric-500 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submittingFeedback}
                className="rounded-xl bg-electric-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-electric-700 disabled:opacity-60"
              >
                {submittingFeedback ? "Submitting..." : "Send Feedback"}
              </button>
            </form>
          </div>
        </div>
      )}

      <ReportNewsModal
        open={reportModalOpen}
        onClose={() => {
          setReportModalOpen(false);
          fetchDashboardData();
        }}
      />
    </div>
  );
}
