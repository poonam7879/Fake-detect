"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ShieldAlert,
  Users,
  FileSearch,
  AlertOctagon,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Flag,
  MessageSquare,
  Settings,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import type {
  PlatformSetting,
  ReportedNewsItem,
  UserFeedbackItem,
  UserProfile,
} from "@/types";

interface AdminOverviewResponse {
  counts: {
    totalUsers: number;
    totalAnalyses: number;
    likelyCredible: number;
    potentiallyFake: number;
    potentiallyMisleading: number;
    unverified: number;
    pendingReports: number;
    newFeedback: number;
  };
  dailyStats: Array<{ date: string; total: number; fake: number; credible: number }>;
  users: UserProfile[];
  analyses: Array<{
    id: string;
    user_email: string;
    headline: string | null;
    prediction: string;
    model_confidence: number;
    category: string;
    detected_language: string;
    created_at: string;
  }>;
  reports: ReportedNewsItem[];
  feedback: UserFeedbackItem[];
  settings: PlatformSetting[];
}

type AdminTab = "analytics" | "users" | "analyses" | "reports" | "feedback" | "settings";

export default function AdminDashboardPage() {
  const { profile, authLoading, showToast } = useApp();
  const [tab, setTab] = useState<AdminTab>("analytics");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noteEdits, setNoteEdits] = useState<Record<string, string>>({});

  const loadAdminOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/overview");
      const json = (await res.json()) as AdminOverviewResponse & { error?: string };
      if (!res.ok) {
        setError(json.error || "Unauthorized.");
        return;
      }
      setData(json);
    } catch {
      setError("Failed to load admin dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      loadAdminOverview();
    }
  }, [authLoading, loadAdminOverview]);

  const handleUpdateUser = async (
    userId: string,
    updates: { role?: "user" | "admin"; isActive?: boolean }
  ) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, ...updates }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(json.error || "Failed to update user.", "error");
      return;
    }
    showToast("User updated.", "success");
    loadAdminOverview();
  };

  const handleUpdateReport = async (
    id: string,
    status: ReportedNewsItem["status"],
    adminNotes: string
  ) => {
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, adminNotes }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(json.error || "Failed to update report.", "error");
      return;
    }
    showToast("Report status updated.", "success");
    loadAdminOverview();
  };

  const handleUpdateFeedback = async (
    id: string,
    status: UserFeedbackItem["status"],
    adminNotes: string
  ) => {
    const res = await fetch("/api/admin/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, adminNotes }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast(json.error || "Failed to update feedback.", "error");
      return;
    }
    showToast("Feedback updated.", "success");
    loadAdminOverview();
  };

  const handleToggleSetting = async (key: string, nextValue: unknown) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value: nextValue }),
    });
    if (!res.ok) {
      showToast("Failed to update setting.", "error");
      return;
    }
    showToast(`Setting "${key}" updated.`, "success");
    loadAdminOverview();
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-electric-600" />
      </div>
    );
  }

  if (error || profile?.role !== "admin" || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-rose-600" />
        <h1 className="mt-4 text-2xl font-extrabold text-navy-900">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || "Your account does not have administrator permissions to view this area."}
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-block rounded-xl bg-navy-900 px-6 py-3 text-sm font-bold text-white"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const breakdownChartData = [
    { name: "Likely Credible", count: data.counts.likelyCredible },
    { name: "Potentially Fake", count: data.counts.potentiallyFake },
    { name: "Misleading", count: data.counts.potentiallyMisleading },
    { name: "Unverified", count: data.counts.unverified },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-500/10 px-3 py-1 text-xs font-bold text-accent-700">
            <ShieldAlert className="h-3.5 w-3.5" />
            Protected Admin Control Center
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor platform verification volume, moderate reported news, and manage users.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-electric-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900">{data.counts.totalUsers}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Analyses</span>
            <FileSearch className="h-4 w-4 text-accent-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900">{data.counts.totalAnalyses}</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
            <span>Potentially Fake</span>
            <AlertOctagon className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-rose-900">
            {data.counts.potentiallyFake}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Likely Credible</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-emerald-900">
            {data.counts.likelyCredible}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Unverified</span>
            <HelpCircle className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900">{data.counts.unverified}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { id: "analytics", label: "Daily Analytics" },
            { id: "reports", label: `Reported News (${data.counts.pendingReports} pending)` },
            { id: "users", label: `Manage Users (${data.users.length})` },
            { id: "analyses", label: `Analysis Records (${data.analyses.length})` },
            { id: "feedback", label: `User Feedback (${data.counts.newFeedback} new)` },
            { id: "settings", label: "Platform Settings" },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? "bg-navy-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Analytics Tab */}
      {tab === "analytics" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <h2 className="text-base font-bold text-navy-900">Daily Analysis Statistics (14 Days)</h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyStats}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total"
                    stroke="#2563EB"
                    fill="#DBEAFE"
                  />
                  <Area
                    type="monotone"
                    dataKey="fake"
                    name="Fake / Misleading"
                    stroke="#EF4444"
                    fill="#FEE2E2"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5">
            <h2 className="text-base font-bold text-navy-900">Classification Breakdown</h2>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Reported News Tab */}
      {tab === "reports" && (
        <div className="mt-6 space-y-4">
          {data.reports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No reported news submissions yet.
            </div>
          ) : (
            data.reports.map((report) => {
              const currentNotes = noteEdits[report.id] ?? report.admin_notes ?? "";
              return (
                <div
                  key={report.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Flag className="h-4 w-4 text-rose-600" />
                        <span className="text-xs font-bold uppercase text-electric-700">
                          {report.status.replace("_", " ")}
                        </span>
                        <span className="text-xs text-slate-400">
                          • Reported by {report.reporter_email} on{" "}
                          {new Date(report.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-navy-900">
                        {report.news_headline}
                      </h3>
                      {report.news_url && (
                        <a
                          href={report.news_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-electric-600 hover:underline break-all"
                        >
                          {report.news_url}
                        </a>
                      )}
                      <p className="mt-2 text-sm text-slate-700">
                        <strong>Reason:</strong> {report.reason}
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{report.description}</p>
                      {report.supporting_evidence && (
                        <p className="mt-1 text-xs text-slate-500">
                          <strong>Evidence:</strong> {report.supporting_evidence}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12">
                    <input
                      type="text"
                      value={currentNotes}
                      onChange={(e) =>
                        setNoteEdits((prev) => ({ ...prev, [report.id]: e.target.value }))
                      }
                      placeholder="Add admin review notes..."
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm sm:col-span-6"
                    />
                    <select
                      defaultValue={report.status}
                      onChange={(e) =>
                        handleUpdateReport(
                          report.id,
                          e.target.value as ReportedNewsItem["status"],
                          currentNotes
                        )
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold sm:col-span-3"
                    >
                      <option value="pending">Pending</option>
                      <option value="under_review">Under Review</option>
                      <option value="verified_fake">Verified Fake</option>
                      <option value="verified_credible">Verified Credible</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handleUpdateReport(report.id, report.status, currentNotes)}
                      className="rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-navy-800 sm:col-span-3"
                    >
                      Save Admin Notes
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Manage Users Tab */}
      {tab === "users" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-navy-900">{u.full_name || "Unnamed User"}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        u.role === "admin"
                          ? "bg-accent-500/15 text-accent-700"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        u.is_active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {u.is_active ? "Active" : "Suspended"}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateUser(u.id, { role: u.role === "admin" ? "user" : "admin" })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                    >
                      {u.role === "admin" ? "Set User" : "Make Admin"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateUser(u.id, { isActive: !u.is_active })}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                    >
                      {u.is_active ? "Suspend" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Analysis Records Tab */}
      {tab === "analyses" && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Headline / Sample</th>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Prediction</th>
                <th className="px-5 py-3.5">Confidence</th>
                <th className="px-5 py-3.5">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.analyses.map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-3.5 max-w-xs truncate font-semibold text-navy-900">
                    <Link href={`/analyze/${a.id}`} className="hover:text-electric-600">
                      {a.headline || `Analysis #${a.id.slice(0, 8)}`}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{a.user_email}</td>
                  <td className="px-5 py-3.5 text-xs font-bold">{a.prediction}</td>
                  <td className="px-5 py-3.5 text-xs">
                    {Number(a.model_confidence).toFixed(1)}%
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">
                    {new Date(a.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* User Feedback Tab */}
      {tab === "feedback" && (
        <div className="mt-6 space-y-4">
          {data.feedback.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No user feedback submitted yet.
            </div>
          ) : (
            data.feedback.map((fb) => (
              <div
                key={fb.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-accent-600" />
                    <span className="text-sm font-bold text-navy-900">
                      {fb.rating}/5 Stars • {fb.category}
                    </span>
                    <span className="text-xs text-slate-400">by {fb.user_email}</span>
                  </div>
                  <select
                    defaultValue={fb.status}
                    onChange={(e) =>
                      handleUpdateFeedback(
                        fb.id,
                        e.target.value as UserFeedbackItem["status"],
                        fb.admin_notes || ""
                      )
                    }
                    className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold"
                  >
                    <option value="new">New</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <p className="mt-2 text-sm text-slate-700">{fb.comment}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Platform Settings Tab */}
      {tab === "settings" && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-electric-600" />
            <h2 className="text-base font-bold text-navy-900">Platform Settings</h2>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {data.settings.map((setting) => {
              const isBool = typeof setting.value === "boolean";
              return (
                <div
                  key={setting.key}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <p className="text-sm font-bold text-navy-900">{setting.key}</p>
                    <p className="text-xs text-slate-500">{setting.description}</p>
                  </div>
                  {isBool ? (
                    <button
                      type="button"
                      onClick={() => handleToggleSetting(setting.key, !setting.value)}
                      className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                        setting.value ? "bg-emerald-600" : "bg-slate-500"
                      }`}
                    >
                      {setting.value ? "Enabled" : "Disabled"}
                    </button>
                  ) : (
                    <code className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700">
                      {JSON.stringify(setting.value)}
                    </code>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
