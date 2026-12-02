import type { FactCheckSource } from "@/types";

export interface FactCheckSearchResult {
  status: "found" | "none_found" | "unconfigured" | "error";
  sources: FactCheckSource[];
  note?: string;
}

const TRUSTED_PUBLISHERS = [
  "reuters",
  "associated press",
  "ap news",
  "afp",
  "factcheck.org",
  "snopes",
  "politifact",
  "full fact",
  "boom",
  "alt news",
  "vishvas news",
  "pib fact check",
  "lead stories",
  "bbc",
  "washington post",
];

function buildSearchQuery(headline: string, text: string): string {
  const cleanHeadline = headline.trim();
  if (cleanHeadline.length >= 12) {
    return cleanHeadline.slice(0, 140);
  }
  const firstSentence = text.split(/[.!?।]/)[0]?.trim() || text;
  return firstSentence.slice(0, 140);
}

function trustPriorityScore(publisher: string): number {
  const lower = publisher.toLowerCase();
  const idx = TRUSTED_PUBLISHERS.findIndex((trusted) => lower.includes(trusted));
  return idx === -1 ? 999 : idx;
}

interface GoogleFactCheckApiClaim {
  text?: string;
  claimReview?: Array<{
    publisher?: { name?: string; site?: string };
    url?: string;
    title?: string;
    reviewDate?: string;
    textualRating?: string;
  }>;
}

export async function searchFactCheckEvidence(
  headline: string,
  text: string
): Promise<FactCheckSearchResult> {
  const apiKey = process.env.FACT_CHECK_API_KEY;
  if (!apiKey) {
    return {
      status: "unconfigured",
      sources: [],
      note: "External fact-checking API is not configured (FACT_CHECK_API_KEY).",
    };
  }

  const query = buildSearchQuery(headline, text);
  if (query.length < 6) {
    return { status: "none_found", sources: [] };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const endpoint = new URL("https://factchecktools.googleapis.com/v1alpha1/claims:search");
    endpoint.searchParams.set("query", query);
    endpoint.searchParams.set("pageSize", "8");
    endpoint.searchParams.set("key", apiKey);

    const response = await fetch(endpoint.toString(), {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: "error",
        sources: [],
        note: `External fact-checking service returned HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as { claims?: GoogleFactCheckApiClaim[] };
    const claims = data.claims ?? [];

    const collected: FactCheckSource[] = [];
    for (const claim of claims) {
      for (const review of claim.claimReview ?? []) {
        if (!review.url || !review.publisher?.name) continue;
        collected.push({
          publisher_name: review.publisher.name,
          article_title: review.title || null,
          source_url: review.url,
          publication_date: review.reviewDate || null,
          matching_claim: claim.text || null,
          fact_check_verdict: review.textualRating || null,
        });
      }
    }

    if (collected.length === 0) {
      return { status: "none_found", sources: [] };
    }

    collected.sort(
      (a, b) => trustPriorityScore(a.publisher_name) - trustPriorityScore(b.publisher_name)
    );

    return {
      status: "found",
      sources: collected.slice(0, 6),
    };
  } catch (err) {
    return {
      status: "error",
      sources: [],
      note: err instanceof Error ? err.message : "Failed to query external fact-checking API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
