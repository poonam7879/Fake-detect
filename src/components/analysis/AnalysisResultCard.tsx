"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  HelpCircle,
  ExternalLink,
  Copy,
  Download,
  Flag,
  RotateCcw,
  Bookmark,
  Sparkles,
  ShieldCheck,
  Calendar,
  Languages,
  FileText,
} from "lucide-react";
import type { AnalysisResult, ClassificationCategory } from "@/types";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";
import { ReportNewsModal } from "@/components/analysis/ReportNewsModal";

interface AnalysisResultCardProps {
  result: AnalysisResult;
  onReset?: () => void;
  onToggleSave?: (id: string, nextSaved: boolean) => void;
}

const BADGE_STYLES: Record<
  ClassificationCategory,
  { bg: string; text: string; border: string; bar: string; icon: React.ComponentType<{ className?: string }> }
> = {
  "Likely Credible": {
    bg: "bg-emerald-50",
    text: "text-emerald-800",
    border: "border-emerald-200",
    bar: "bg-emerald-500",
    icon: CheckCircle2,
  },
  "Potentially Fake": {
    bg: "bg-rose-50",
    text: "text-rose-800",
    border: "border-rose-200",
    bar: "bg-rose-500",
    icon: AlertOctagon,
  },
  "Potentially Misleading": {
    bg: "bg-amber-50",
    text: "text-amber-800",
    border: "border-amber-200",
    bar: "bg-amber-500",
    icon: AlertTriangle,
  },
  Unverified: {
    bg: "bg-slate-100",
    text: "text-slate-800",
    border: "border-slate-300",
    bar: "bg-accent-600",
    icon: HelpCircle,
  },
};

export function AnalysisResultCard({
  result,
  onReset,
  onToggleSave,
}: AnalysisResultCardProps) {
  const { locale, user, showToast } = useApp();
  const dict = getDictionary(locale);
  const [explanationLang, setExplanationLang] = useState<"en" | "hi">(
    locale === "hi" && result.ai_explanation_hi ? "hi" : "en"
  );
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [isSaved, setIsSaved] = useState(result.is_saved);

  const badge = BADGE_STYLES[result.prediction] ?? BADGE_STYLES.Unverified;
  const StatusIcon = badge.icon;

  const formattedDate = new Date(result.created_at).toLocaleString(
    locale === "hi" ? "hi-IN" : "en-US",
    { dateStyle: "medium", timeStyle: "short" }
  );

  const activeExplanation =
    explanationLang === "hi" && result.ai_explanation_hi
      ? result.ai_explanation_hi
      : result.ai_explanation;

  const handleCopy = async () => {
    const summary = [
      `TruthGuard AI Verification Report`,
      `Date: ${formattedDate}`,
      `Classification: ${result.prediction}`,
      `Model Confidence (not truth probability): ${result.model_confidence}%`,
      `Risk Indicator: ${result.risk_indicator}`,
      result.headline ? `Headline: ${result.headline}` : "",
      `AI Explanation: ${activeExplanation}`,
      result.fact_check_sources.length > 0
        ? `External Fact-Checks:\n${result.fact_check_sources
            .map((s) => `- ${s.publisher_name}: ${s.fact_check_verdict || "Review"} (${s.source_url})`)
            .join("\n")}`
        : `External Fact-Checks: No matching fact-checking evidence found.`,
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      await navigator.clipboard.writeText(summary);
      showToast("Verification result copied to clipboard.", "success");
    } catch {
      showToast("Failed to copy to clipboard.", "error");
    }
  };

  const handleDownload = () => {
    const reportContent = {
      platform: "TruthGuard AI",
      disclaimer:
        "Model predictions and confidence scores reflect automated linguistic pattern analysis, not verified truth probability.",
      analysisDate: result.created_at,
      headline: result.headline,
      sourceUrl: result.source_url,
      originalNewsText: result.news_text,
      detectedLanguage: result.language_label,
      category: result.category,
      prediction: result.prediction,
      modelConfidencePercent: result.model_confidence,
      riskIndicator: result.risk_indicator,
      aiModelUsed: result.model_name,
      aiExplanationEn: result.ai_explanation,
      aiExplanationHi: result.ai_explanation_hi,
      suspiciousClaims: result.suspicious_claims,
      verificationSuggestions: result.verification_suggestions,
      externalFactCheckSources: result.fact_check_sources,
    };

    const blob = new Blob([JSON.stringify(reportContent, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `truthguard-report-${new Date(result.created_at).toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Report downloaded.", "success");
  };

  const handleToggleSave = async () => {
    if (!result.id || !user) {
      showToast("Sign in and analyze to save reports to your dashboard.", "info");
      return;
    }
    const next = !isSaved;
    setIsSaved(next);
    try {
      const res = await fetch("/api/history", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: result.id, is_saved: next }),
      });
      if (!res.ok) throw new Error("Failed");
      onToggleSave?.(result.id, next);
      showToast(next ? "Report bookmarked in Saved Reports." : "Removed from Saved Reports.", "success");
    } catch {
      setIsSaved(!next);
      showToast("Could not update bookmark.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Calendar className="h-4 w-4 text-electric-600" />
          <span>
            {dict.results.analysisDate}: <strong className="text-slate-700">{formattedDate}</strong>
          </span>
          <span className="mx-1 text-slate-300">•</span>
          <Languages className="h-4 w-4 text-accent-600" />
          <span>{result.language_label}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {result.id && user && (
            <button
              type="button"
              onClick={handleToggleSave}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                isSaved
                  ? "border-electric-300 bg-electric-50 text-electric-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? "fill-electric-600" : ""}`} />
              {isSaved ? dict.results.savedReport : dict.results.saveReport}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Copy className="h-3.5 w-3.5" />
            {dict.results.copyResult}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Download className="h-3.5 w-3.5" />
            {dict.results.downloadReport}
          </button>
          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
          >
            <Flag className="h-3.5 w-3.5" />
            {dict.results.reportNews}
          </button>
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {dict.results.analyzeAnother}
            </button>
          )}
        </div>
      </div>

      {!result.language_supported && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {dict.analyzer.unsupportedLangWarning}
        </div>
      )}

      {/* AI Model Prediction Card (Clearly Distinct from Fact-Checks) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-electric-600" />
            <span className="text-xs font-bold uppercase tracking-wider text-electric-700">
              AI Model Prediction (Automated Linguistic Analysis)
            </span>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            Model: {result.model_name}
          </span>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {/* Predicted Classification */}
          <div className={`rounded-xl border p-4 ${badge.bg} ${badge.border}`}>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-75">
              {dict.results.prediction}
            </p>
            <div className={`mt-2 flex items-center gap-2 ${badge.text}`}>
              <StatusIcon className="h-6 w-6 shrink-0" />
              <span className="text-xl font-extrabold">{result.prediction}</span>
            </div>
            <p className="mt-1.5 text-xs opacity-80">Category: {result.category}</p>
          </div>

          {/* Model Confidence Score */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {dict.results.confidence}
            </p>
            <p className="mt-2 text-2xl font-extrabold text-navy-900">
              {result.model_confidence.toFixed(1)}%
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full ${badge.bar}`}
                style={{ width: `${Math.min(100, Math.max(4, result.model_confidence))}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">{dict.results.confidenceSub}</p>
          </div>

          {/* Risk Indicator */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {dict.results.riskIndicator}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex rounded-lg px-3 py-1 text-base font-extrabold ${
                  result.risk_indicator === "High"
                    ? "bg-rose-100 text-rose-800"
                    : result.risk_indicator === "Medium"
                    ? "bg-amber-100 text-amber-800"
                    : result.risk_indicator === "Low"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-800"
                }`}
              >
                {result.risk_indicator} Risk
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Does not constitute absolute proof of truth or falsehood.
            </p>
          </div>
        </div>
      </div>

      {/* AI Explanation + Claims + Suggestions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-navy-900">{dict.results.aiExplanation}</h3>
              {result.ai_explanation_hi && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setExplanationLang("en")}
                    className={`rounded-md px-2.5 py-1 ${
                      explanationLang === "en" ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => setExplanationLang("hi")}
                    className={`rounded-md px-2.5 py-1 ${
                      explanationLang === "hi" ? "bg-white text-navy-900 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    हिंदी
                  </button>
                </div>
              )}
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {activeExplanation}
            </p>
          </div>

          {/* Original News Text */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-navy-900">
              <FileText className="h-4 w-4 text-electric-600" />
              <h3 className="text-base font-bold">{dict.results.originalText}</h3>
            </div>
            {result.headline && (
              <p className="mt-3 text-base font-bold text-slate-900">{result.headline}</p>
            )}
            {result.source_url && (
              <a
                href={result.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-electric-600 hover:underline break-all"
              >
                {result.source_url}
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            )}
            <p className="mt-3 max-h-60 overflow-y-auto rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700 border border-slate-100">
              {result.news_text}
            </p>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-5">
          {/* Suspicious Claims */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-navy-900">{dict.results.suspiciousClaims}</h3>
            {result.suspicious_claims.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {result.suspicious_claims.map((claim, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl bg-amber-50/70 p-3 text-sm text-amber-950 border border-amber-100"
                  >
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{claim}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                No specific suspicious claims flagged by the linguistic explainer.
              </p>
            )}
          </div>

          {/* Verification Suggestions */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-navy-900">
              {dict.results.verificationSuggestions}
            </h3>
            <ul className="mt-3 space-y-2.5">
              {result.verification_suggestions.map((tip, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl bg-electric-50/50 p-3 text-sm text-slate-700 border border-electric-100"
                >
                  <ShieldCheck className="h-4 w-4 text-electric-600 shrink-0 mt-0.5" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* External Fact-Checking Evidence (Separate Section) */}
      <div className="rounded-2xl border-2 border-navy-900/15 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-navy-900">{dict.results.factCheckSources}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{dict.results.factCheckDistinction}</p>
          </div>
          <span className="rounded-full bg-navy-900 px-3 py-1 text-[11px] font-semibold text-white">
            Independent Fact-Checkers
          </span>
        </div>

        {result.fact_check_sources.length > 0 ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {result.fact_check_sources.map((src, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-electric-700">
                      {src.publisher_name}
                    </span>
                    {src.fact_check_verdict && (
                      <span className="rounded-full bg-navy-900/10 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                        Verdict: {src.fact_check_verdict}
                      </span>
                    )}
                  </div>
                  {src.article_title && (
                    <h4 className="mt-2 text-sm font-bold text-slate-900">{src.article_title}</h4>
                  )}
                  {src.matching_claim && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      <strong>Claim:</strong> {src.matching_claim}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs">
                  <span className="text-slate-500">
                    {src.publication_date
                      ? new Date(src.publication_date).toLocaleDateString()
                      : "Date unavailable"}
                  </span>
                  <a
                    href={src.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-electric-600 hover:underline"
                  >
                    Read Fact-Check
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-sm font-bold text-navy-900">{dict.results.noFactChecks}</p>
            <p className="mt-1 text-xs text-slate-500">{dict.results.noFactChecksNote}</p>
            {result.fact_check_note && (
              <p className="mt-2 text-[11px] text-slate-400">{result.fact_check_note}</p>
            )}
          </div>
        )}
      </div>

      <ReportNewsModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        defaultHeadline={result.headline || result.news_text.slice(0, 120)}
        defaultUrl={result.source_url || ""}
        analysisId={result.id}
      />
    </div>
  );
}
