"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  FileText,
  Heading,
  Link2,
  SearchCheck,
  Loader2,
  AlertCircle,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";
import type { AnalysisResult } from "@/types";
import { AnalysisResultCard } from "@/components/analysis/AnalysisResultCard";

type InputMode = "text" | "headline" | "url";

const PIPELINE_STEPS = [
  "Validating & preprocessing input...",
  "Detecting language (English / Hindi / Hinglish)...",
  "Running Hugging Face fake news classifier...",
  "Generating Gemini AI explanation & querying fact-checkers...",
];

export default function AnalyzePage() {
  const { locale, user, showToast } = useApp();
  const dict = getDictionary(locale);

  const [mode, setMode] = useState<InputMode>("text");
  const [headline, setHeadline] = useState("");
  const [newsText, setNewsText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState<{ message: string; isServiceUnavailable?: boolean } | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    setStepIdx(0);

    const timer = setInterval(() => {
      setStepIdx((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 1100);

    try {
      const payload = {
        headline: mode === "headline" || mode === "text" ? headline : "",
        newsText: mode === "text" ? newsText : "",
        sourceUrl: mode === "url" ? sourceUrl : "",
        uiLanguage: locale,
      };

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as AnalysisResult & {
        error?: string;
        serviceUnavailable?: boolean;
      };

      if (!response.ok) {
        setError({
          message: data.error || "Unable to complete analysis.",
          isServiceUnavailable: response.status === 503 || data.serviceUnavailable,
        });
        return;
      }

      setResult(data);
      showToast(
        data.saved_to_history
          ? "Analysis complete and saved to your dashboard history."
          : "Analysis complete.",
        "success"
      );
    } catch {
      setError({ message: "Network error while contacting the analysis service." });
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-electric-50 px-3 py-1 text-xs font-bold text-electric-700">
            <Sparkles className="h-3.5 w-3.5" />
            AI News Detection Module
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-navy-900">{dict.analyzer.title}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">{dict.analyzer.subtitle}</p>
        </div>

        {!user && (
          <div className="rounded-xl border border-electric-200 bg-electric-50/70 px-4 py-2.5 text-xs text-navy-900">
            <Link href="/login" className="font-bold text-electric-700 hover:underline">
              Sign in
            </Link>{" "}
            to automatically save your analysis history &amp; reports.
          </div>
        )}
      </div>

      {result ? (
        <AnalysisResultCard result={result} onReset={handleReset} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {/* Input Mode Tabs */}
          <div className="grid grid-cols-1 gap-2 rounded-xl bg-slate-100 p-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                mode === "text"
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-slate-600 hover:text-navy-900"
              }`}
            >
              <FileText className="h-4 w-4 text-electric-600" />
              {dict.analyzer.tabText}
            </button>
            <button
              type="button"
              onClick={() => setMode("headline")}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                mode === "headline"
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-slate-600 hover:text-navy-900"
              }`}
            >
              <Heading className="h-4 w-4 text-accent-600" />
              {dict.analyzer.tabHeadline}
            </button>
            <button
              type="button"
              onClick={() => setMode("url")}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                mode === "url"
                  ? "bg-white text-navy-900 shadow-sm"
                  : "text-slate-600 hover:text-navy-900"
              }`}
            >
              <Link2 className="h-4 w-4 text-emerald-600" />
              {dict.analyzer.tabUrl}
            </button>
          </div>

          {error && (
            <div
              className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                error.isServiceUnavailable
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {error.isServiceUnavailable ? (
                <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
              )}
              <div>
                <p className="font-bold">
                  {error.isServiceUnavailable ? "AI Service Unavailable" : "Validation / Input Error"}
                </p>
                <p className="mt-1">{error.message}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleAnalyze} className="mt-6 space-y-5">
            {(mode === "text" || mode === "headline") && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {mode === "headline" ? "News Headline *" : dict.analyzer.headlineLabel}
                </label>
                <input
                  type="text"
                  required={mode === "headline"}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder={dict.analyzer.headlinePlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-electric-500 focus:bg-white"
                />
              </div>
            )}

            {mode === "text" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {dict.analyzer.textLabel} *
                </label>
                <textarea
                  required
                  rows={7}
                  value={newsText}
                  onChange={(e) => setNewsText(e.target.value)}
                  placeholder={dict.analyzer.textPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed outline-none focus:border-electric-500 focus:bg-white"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                  <span>Supports English, Hindi (देवनागरी), and Hinglish</span>
                  <span>{newsText.length} / 12,000</span>
                </div>
              </div>
            )}

            {mode === "url" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  {dict.analyzer.urlLabel} *
                </label>
                <input
                  type="url"
                  required
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder={dict.analyzer.urlPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-electric-500 focus:bg-white"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Only public HTTP/HTTPS news URLs are allowed. Some publishers block automated text extraction.
                </p>
              </div>
            )}

            {loading && (
              <div className="rounded-xl border border-electric-200 bg-electric-50/70 p-4">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-electric-600" />
                  <div>
                    <p className="text-sm font-bold text-navy-900">{dict.analyzer.analyzing}</p>
                    <p className="text-xs text-electric-700">{PIPELINE_STEPS[stepIdx]}</p>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <p className="max-w-xl text-xs text-slate-500">{dict.analyzer.disclaimer}</p>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-navy-900 via-electric-600 to-accent-600 px-6 py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <SearchCheck className="h-4 w-4" />
                )}
                {dict.analyzer.analyzeButton}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
