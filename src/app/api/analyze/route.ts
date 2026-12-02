import { NextResponse } from "next/server";
import { analyzeRequestSchema, preprocessNewsText } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { detectLanguage } from "@/lib/language";
import { extractArticleFromUrl } from "@/lib/ai/url-extractor";
import { classifyWithHuggingFace, ServiceUnavailableError } from "@/lib/ai/huggingface";
import { generateNewsExplanation } from "@/lib/ai/gemini";
import { searchFactCheckEvidence } from "@/lib/ai/factcheck";
import { getAuthenticatedSession } from "@/lib/supabase/server";
import type { AnalysisResult } from "@/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const clientIp = getClientIp(request.headers);
  const rate = checkRateLimit(`analyze:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded. Please wait before submitting another analysis.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input." },
      { status: 400 }
    );
  }

  const { uiLanguage } = parsed.data;
  let headline = preprocessNewsText(parsed.data.headline || "");
  let newsText = preprocessNewsText(parsed.data.newsText || "");
  let sourceUrl = parsed.data.sourceUrl?.trim() || "";

  // Step 2 (optional URL extraction) + Clean & Preprocess
  if (sourceUrl) {
    try {
      const extracted = await extractArticleFromUrl(sourceUrl);
      sourceUrl = extracted.finalUrl;
      if (!headline && extracted.headline) {
        headline = extracted.headline;
      }
      if (!newsText && extracted.text) {
        newsText = extracted.text;
      }
    } catch (err) {
      if (!newsText && !headline) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? err.message
                : "Failed to retrieve content from the provided URL.",
          },
          { status: 400 }
        );
      }
    }
  }

  const combinedText = [headline, newsText].filter(Boolean).join(". ").trim();
  if (combinedText.length < 10) {
    return NextResponse.json(
      { error: "Please provide at least 10 characters of news headline or article text." },
      { status: 400 }
    );
  }

  // Step 3: Detect Language
  const langInfo = detectLanguage(combinedText);

  // Step 4 & 5: Hugging Face Fake News Classification (never fabricate fake scores if unavailable)
  let classification;
  try {
    classification = await classifyWithHuggingFace(combinedText, langInfo.code);
  } catch (err) {
    if (err instanceof ServiceUnavailableError) {
      return NextResponse.json(
        {
          error: err.message,
          serviceUnavailable: true,
          service: err.service,
        },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      {
        error: "AI classification service is temporarily unavailable. Please try again later.",
        serviceUnavailable: true,
        service: "huggingface",
      },
      { status: 503 }
    );
  }

  // Step 6 & 7: Run Gemini explanation and Google Fact Check API in parallel
  const [geminiResult, factCheckResult] = await Promise.all([
    generateNewsExplanation({
      text: newsText || headline,
      headline,
      prediction: classification.prediction,
      modelConfidence: classification.modelConfidence,
      detectedLanguage: langInfo.code,
      uiLanguage,
    }),
    searchFactCheckEvidence(headline, newsText || headline),
  ]);

  const createdAt = new Date().toISOString();

  const result: AnalysisResult = {
    headline: headline || null,
    news_text: newsText || headline,
    source_url: sourceUrl || null,
    detected_language: langInfo.code,
    language_label: langInfo.label,
    language_supported: langInfo.supported,
    input_language: uiLanguage,
    category: geminiResult.category,
    prediction: classification.prediction,
    model_confidence: classification.modelConfidence,
    risk_indicator: classification.riskIndicator,
    ai_explanation: geminiResult.explanationEn,
    ai_explanation_hi: geminiResult.explanationHi,
    explanation_status: geminiResult.available ? "available" : "unavailable",
    explanation_error: geminiResult.error,
    suspicious_claims: geminiResult.suspiciousClaims,
    verification_suggestions: geminiResult.verificationSuggestions,
    raw_model_scores: classification.rawScores,
    model_name: classification.modelName,
    fact_check_sources: factCheckResult.sources,
    fact_check_status: factCheckResult.status,
    fact_check_note: factCheckResult.note,
    is_saved: false,
    saved_to_history: false,
    created_at: createdAt,
  };

  // Step 8: Persist to Supabase if user is authenticated
  const { user, supabase } = await getAuthenticatedSession();
  if (user && supabase) {
    const { data: inserted, error: insertError } = await supabase
      .from("news_analysis")
      .insert({
        user_id: user.id,
        headline: result.headline,
        news_text: result.news_text,
        source_url: result.source_url,
        detected_language: result.detected_language,
        input_language: result.input_language,
        category: result.category,
        prediction: result.prediction,
        model_confidence: result.model_confidence,
        risk_indicator: result.risk_indicator,
        ai_explanation: result.ai_explanation,
        ai_explanation_hi: result.ai_explanation_hi,
        suspicious_claims: result.suspicious_claims,
        verification_suggestions: result.verification_suggestions,
        raw_model_scores: result.raw_model_scores,
        model_name: result.model_name,
      })
      .select("id, created_at")
      .single();

    if (!insertError && inserted) {
      result.id = inserted.id;
      result.user_id = user.id;
      result.created_at = inserted.created_at;
      result.saved_to_history = true;

      if (result.fact_check_sources.length > 0) {
        await supabase.from("fact_check_sources").insert(
          result.fact_check_sources.map((src) => ({
            analysis_id: inserted.id,
            publisher_name: src.publisher_name,
            article_title: src.article_title,
            source_url: src.source_url,
            publication_date: src.publication_date,
            matching_claim: src.matching_claim,
            fact_check_verdict: src.fact_check_verdict,
          }))
        );
      }
    }
  }

  return NextResponse.json(result, { status: 200 });
}
