"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
import type { AnalysisResult, FactCheckSource } from "@/types";
import { AnalysisResultCard } from "@/components/analysis/AnalysisResultCard";

interface DbAnalysisRecord {
  id: string;
  user_id: string;
  headline: string | null;
  news_text: string;
  source_url: string | null;
  detected_language: "en" | "hi" | "hinglish" | "unsupported";
  input_language: "en" | "hi";
  category: string;
  prediction: AnalysisResult["prediction"];
  model_confidence: number;
  risk_indicator: AnalysisResult["risk_indicator"];
  ai_explanation: string;
  ai_explanation_hi: string | null;
  suspicious_claims: string[];
  verification_suggestions: string[];
  raw_model_scores: Record<string, number>;
  model_name: string | null;
  is_saved: boolean;
  created_at: string;
  fact_check_sources?: FactCheckSource[];
}

export default function AnalysisDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/history/${params.id}`);
        const data = (await res.json()) as { item?: DbAnalysisRecord; error?: string };
        if (!res.ok || !data.item) {
          setError(data.error || "Analysis record not found.");
          return;
        }

        const item = data.item;
        const langMap: Record<string, string> = {
          en: "English",
          hi: "Hindi",
          hinglish: "Hinglish",
          unsupported: "Unsupported Language",
        };

        setResult({
          id: item.id,
          user_id: item.user_id,
          headline: item.headline,
          news_text: item.news_text,
          source_url: item.source_url,
          detected_language: item.detected_language,
          language_label: langMap[item.detected_language] || "English",
          language_supported: item.detected_language !== "unsupported",
          input_language: item.input_language,
          category: item.category,
          prediction: item.prediction,
          model_confidence: Number(item.model_confidence),
          risk_indicator: item.risk_indicator,
          ai_explanation: item.ai_explanation,
          ai_explanation_hi: item.ai_explanation_hi,
          explanation_status: "available",
          suspicious_claims: Array.isArray(item.suspicious_claims) ? item.suspicious_claims : [],
          verification_suggestions: Array.isArray(item.verification_suggestions)
            ? item.verification_suggestions
            : [],
          raw_model_scores: item.raw_model_scores || {},
          model_name: item.model_name || "Hugging Face Classifier",
          fact_check_sources: item.fact_check_sources ?? [],
          fact_check_status: (item.fact_check_sources?.length ?? 0) > 0 ? "found" : "none_found",
          is_saved: item.is_saved,
          saved_to_history: true,
          created_at: item.created_at,
        });
      } catch {
        setError("Failed to load analysis details.");
      } finally {
        setLoading(false);
      }
    }

    if (params.id) load();
  }, [params.id]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-electric-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20">
          <Loader2 className="h-7 w-7 animate-spin text-electric-600" />
        </div>
      ) : error || !result ? (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error || "Record unavailable."}</span>
        </div>
      ) : (
        <AnalysisResultCard result={result} onReset={() => router.push("/analyze")} />
      )}
    </div>
  );
}
