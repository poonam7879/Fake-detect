import type { ClassificationCategory, DetectedLanguage, RiskIndicator } from "@/types";

export class ServiceUnavailableError extends Error {
  public readonly service: string;
  public readonly statusCode: number;

  constructor(message: string, service = "huggingface", statusCode = 503) {
    super(message);
    this.name = "ServiceUnavailableError";
    this.service = service;
    this.statusCode = statusCode;
  }
}

export interface HuggingFaceClassificationResult {
  prediction: ClassificationCategory;
  modelConfidence: number;
  riskIndicator: RiskIndicator;
  rawScores: Record<string, number>;
  modelName: string;
}

interface HFLabelScore {
  label: string;
  score: number;
}

interface HFZeroShotResponse {
  labels?: string[];
  scores?: number[];
  error?: string;
  estimated_time?: number;
}

const DEFAULT_EN_MODEL = "hamzab/roberta-fake-news-classification";
const DEFAULT_MULTILINGUAL_MODEL = "joeddav/xlm-roberta-large-xnli";
const DEFAULT_FALLBACK_EN_MODEL = "facebook/bart-large-mnli";

async function queryHuggingFaceEndpoint(
  model: string,
  token: string,
  payload: Record<string, unknown>
): Promise<unknown> {
  const endpoint = `https://router.huggingface.co/hf-inference/models/${model}`;

  const doFetch = async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    try {
      return await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
    } finally {
      clearTimeout(timeout);
    }
  };

  let response = await doFetch();

  if (response.status === 503) {
    const body = (await response.json().catch(() => ({}))) as {
      estimated_time?: number;
      error?: string;
    };
    const waitMs = Math.min(3500, Math.max(1200, Math.round((body.estimated_time ?? 2) * 1000)));
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    response = await doFetch();
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new ServiceUnavailableError(
      `Hugging Face Inference API returned HTTP ${response.status} for model ${model}. ${errorText.slice(0, 160)}`,
      "huggingface",
      503
    );
  }

  return response.json();
}

export function mapClassificationScores(
  scores: Record<string, number>
): {
  prediction: ClassificationCategory;
  modelConfidence: number;
  riskIndicator: RiskIndicator;
} {
  const fakeScore = scores.fake ?? 0;
  const misleadingScore = scores.misleading ?? 0;
  const credibleScore = scores.credible ?? 0;
  const unverifiedScore = scores.unverified ?? 0;

  const combinedSuspicious = Math.max(fakeScore, misleadingScore);

  if (fakeScore >= 0.65 && fakeScore >= credibleScore) {
    return {
      prediction: "Potentially Fake",
      modelConfidence: Number((fakeScore * 100).toFixed(2)),
      riskIndicator: "High",
    };
  }

  if (misleadingScore >= 0.45 || (fakeScore >= 0.45 && fakeScore < 0.65)) {
    return {
      prediction: "Potentially Misleading",
      modelConfidence: Number((combinedSuspicious * 100).toFixed(2)),
      riskIndicator: "Medium",
    };
  }

  if (credibleScore >= 0.62 && credibleScore > combinedSuspicious) {
    return {
      prediction: "Likely Credible",
      modelConfidence: Number((credibleScore * 100).toFixed(2)),
      riskIndicator: "Low",
    };
  }

  const maxScore = Math.max(fakeScore, misleadingScore, credibleScore, unverifiedScore, 0.5);
  return {
    prediction: "Unverified",
    modelConfidence: Number((maxScore * 100).toFixed(2)),
    riskIndicator: "Uncertain",
  };
}

function parseBinaryFakeNewsScores(raw: unknown): Record<string, number> | null {
  const items: HFLabelScore[] = Array.isArray(raw)
    ? Array.isArray(raw[0])
      ? (raw[0] as HFLabelScore[])
      : (raw as HFLabelScore[])
    : [];

  if (items.length === 0) return null;

  let fake = 0;
  let credible = 0;

  for (const item of items) {
    const label = String(item.label || "").toLowerCase();
    const score = Number(item.score ?? 0);
    if (
      label.includes("fake") ||
      label.includes("false") ||
      label === "label_0" ||
      label === "0"
    ) {
      fake = Math.max(fake, score);
    } else if (
      label.includes("real") ||
      label.includes("true") ||
      label.includes("credible") ||
      label === "label_1" ||
      label === "1"
    ) {
      credible = Math.max(credible, score);
    }
  }

  if (fake === 0 && credible === 0) return null;

  return {
    fake: Number(fake.toFixed(4)),
    credible: Number(credible.toFixed(4)),
  };
}

function parseZeroShotScores(raw: unknown): Record<string, number> | null {
  const data = raw as HFZeroShotResponse;
  if (!Array.isArray(data?.labels) || !Array.isArray(data?.scores)) {
    return null;
  }

  const mapped: Record<string, number> = {
    fake: 0,
    misleading: 0,
    credible: 0,
    unverified: 0,
  };

  data.labels.forEach((label, index) => {
    const score = Number(data.scores?.[index] ?? 0);
    const lower = label.toLowerCase();
    if (lower.includes("fake") || lower.includes("fabricated")) {
      mapped.fake = score;
    } else if (lower.includes("misleading") || lower.includes("sensational")) {
      mapped.misleading = score;
    } else if (lower.includes("credible") || lower.includes("factual")) {
      mapped.credible = score;
    } else {
      mapped.unverified = score;
    }
  });

  return mapped;
}

export async function classifyWithHuggingFace(
  text: string,
  language: DetectedLanguage
): Promise<HuggingFaceClassificationResult> {
  const token = process.env.HUGGINGFACE_API_TOKEN;
  if (!token) {
    throw new ServiceUnavailableError(
      "AI classification service is unavailable because HUGGINGFACE_API_TOKEN is not configured on the server.",
      "huggingface",
      503
    );
  }

  const truncated = text.slice(0, 1800);
  const candidateLabels = [
    "credible factual news reporting",
    "fabricated fake news",
    "misleading or sensational claim",
    "unverified claim lacking clear evidence",
  ];

  const enModel = process.env.HUGGINGFACE_EN_MODEL || DEFAULT_EN_MODEL;
  const multiModel = process.env.HUGGINGFACE_MULTILINGUAL_MODEL || DEFAULT_MULTILINGUAL_MODEL;

  if (language === "hi" || language === "hinglish" || language === "unsupported") {
    const raw = await queryHuggingFaceEndpoint(multiModel, token, {
      inputs: truncated,
      parameters: { candidate_labels: candidateLabels },
    });
    const scores = parseZeroShotScores(raw);
    if (!scores) {
      throw new ServiceUnavailableError(
        "Multilingual Hugging Face classification model returned an unreadable response.",
        "huggingface",
        503
      );
    }
    const mapped = mapClassificationScores(scores);
    return { ...mapped, rawScores: scores, modelName: multiModel };
  }

  try {
    const raw = await queryHuggingFaceEndpoint(enModel, token, {
      inputs: truncated,
    });
    const scores = parseBinaryFakeNewsScores(raw);
    if (scores) {
      const mapped = mapClassificationScores(scores);
      return { ...mapped, rawScores: scores, modelName: enModel };
    }
  } catch (primaryErr) {
    if (primaryErr instanceof ServiceUnavailableError) {
      const fallbackRaw = await queryHuggingFaceEndpoint(DEFAULT_FALLBACK_EN_MODEL, token, {
        inputs: truncated,
        parameters: { candidate_labels: candidateLabels },
      });
      const fallbackScores = parseZeroShotScores(fallbackRaw);
      if (fallbackScores) {
        const mapped = mapClassificationScores(fallbackScores);
        return { ...mapped, rawScores: fallbackScores, modelName: DEFAULT_FALLBACK_EN_MODEL };
      }
    }
    throw primaryErr;
  }

  throw new ServiceUnavailableError(
    "Hugging Face classification service did not return valid model scores.",
    "huggingface",
    503
  );
}
