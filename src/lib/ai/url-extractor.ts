import { preprocessNewsText, validatePublicUrl } from "@/lib/validation";

export interface ExtractedArticle {
  headline: string;
  text: string;
  finalUrl: string;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export async function extractArticleFromUrl(rawUrl: string): Promise<ExtractedArticle> {
  const check = validatePublicUrl(rawUrl);
  if (!check.valid || !check.url) {
    throw new Error(check.error || "Invalid URL.");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(check.url.toString(), {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "TruthGuardAI-Verifier/1.0 (+https://truthguard.vercel.app)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    if (!response.ok) {
      throw new Error(`Could not fetch URL (HTTP ${response.status}). Please paste the article text directly.`);
    }

    const finalCheck = validatePublicUrl(response.url || check.url.toString());
    if (!finalCheck.valid) {
      throw new Error("Redirect target is blocked for security reasons.");
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain")) {
      throw new Error("The URL did not return readable HTML or text content.");
    }

    const html = await response.text();
    const ogTitleMatch = html.match(
      /<meta[^>]+(?:property|name)=["'](?:og:title|twitter:title)["'][^>]+content=["']([^"']+)["']/i
    );
    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const headline = decodeHtmlEntities(
      preprocessNewsText((ogTitleMatch?.[1] || titleTagMatch?.[1] || "").trim())
    ).slice(0, 300);

    const paragraphs: string[] = [];
    const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
    let match: RegExpExecArray | null;
    while ((match = pRegex.exec(html)) !== null && paragraphs.length < 40) {
      const cleaned = decodeHtmlEntities(preprocessNewsText(match[1]));
      if (cleaned.length >= 35) {
        paragraphs.push(cleaned);
      }
    }

    const bodyText =
      paragraphs.length > 0
        ? paragraphs.join(" ")
        : decodeHtmlEntities(preprocessNewsText(html)).slice(0, 5000);

    if (bodyText.length < 30 && headline.length < 10) {
      throw new Error("Could not extract sufficient article text from this URL. Please paste the article text directly.");
    }

    return {
      headline,
      text: bodyText.slice(0, 7500),
      finalUrl: response.url || check.url.toString(),
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Fetching the article URL timed out. Please paste the news text directly.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
