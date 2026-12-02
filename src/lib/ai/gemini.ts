import { GoogleGenerativeAI } from "@google/generative-ai";
import type { ClassificationCategory, DetectedLanguage, SupportedLocale } from "@/types";

export interface GeminiExplanationResult {
  available: boolean;
  explanationEn: string;
  explanationHi: string | null;
  suspiciousClaims: string[];
  verificationSuggestions: string[];
  category: string;
  error?: string;
}

const VALID_CATEGORIES = [
  "Politics",
  "Health & Medicine",
  "Science & Tech",
  "Finance & Economy",
  "Social Media & Viral",
  "World Affairs",
  "Sports & Entertainment",
  "General",
];

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const fenced = rawText.match(/```json\s*([\s\S]*?)```/i) || rawText.match(/```([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : rawText;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function generateNewsExplanation(params: {
  text: string;
  headline: string;
  prediction: ClassificationCategory;
  modelConfidence: number;
  detectedLanguage: DetectedLanguage;
  uiLanguage: SupportedLocale;
}): Promise<GeminiExplanationResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      available: false,
      explanationEn:
        "AI explanation service is currently unavailable because GEMINI_API_KEY is not configured.",
      explanationHi:
        params.uiLanguage === "hi" || params.detectedLanguage === "hi"
          ? "GEMINI_API_KEY कॉन्फ़िगर न होने के कारण एआई व्याख्या सेवा अभी उपलब्ध नहीं है।"
          : null,
      suspiciousClaims: [],
      verificationSuggestions: [
        "Cross-check the headline with at least two established news organizations.",
        "Search official government or institutional statements if the claim cites policy or data.",
        "Check publication date, author attribution, and original media sources.",
      ],
      category: "General",
      error: "GEMINI_API_KEY is not configured.",
    };
  }

  const needsHindi = params.uiLanguage === "hi" || params.detectedLanguage === "hi" || params.detectedLanguage === "hinglish";

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const model = genAI.getGenerativeModel({ model: modelName });

    const prompt = `You are a neutral, careful misinformation analyst for TruthGuard AI.
Analyze the following news content alongside the Hugging Face classification output.

CRITICAL RULES:
1. NEVER claim that an AI classification proves the news is definitely true or definitely false. Frame it strictly as linguistic/pattern risk indicators and model confidence.
2. Do NOT invent URLs, publishers, or external fact-check verdicts.
3. Return ONLY valid JSON with these exact keys:
{
  "explanation_en": "Clear 2-4 sentence neutral analysis explaining why the text triggered the classification '${params.prediction}' (model confidence ${params.modelConfidence}%), highlighting tone, sourcing, or red flags.",
  "explanation_hi": ${needsHindi ? '"Clear 2-4 sentence Hindi (Devanagari) translation/explanation conveying the same neutral analysis."' : "null"},
  "suspicious_claims": ["Up to 4 concise specific claims or linguistic red flags found in the text (empty array if none)."],
  "verification_suggestions": ["3 to 4 actionable verification steps a reader can take right now."],
  "category": "One of: ${VALID_CATEGORIES.join(", ")}"
}

Headline: ${params.headline || "(none provided)"}
Detected Language: ${params.detectedLanguage}
HF Model Classification: ${params.prediction} (${params.modelConfidence}% model confidence)
News Text:
"""
${params.text.slice(0, 3500)}
"""`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const parsed = extractJsonObject(responseText);

    if (!parsed) {
      throw new Error("Gemini returned a non-JSON response.");
    }

    const explanationEn =
      typeof parsed.explanation_en === "string" && parsed.explanation_en.trim()
        ? parsed.explanation_en.trim()
        : responseText.slice(0, 600);

    const explanationHi =
      typeof parsed.explanation_hi === "string" && parsed.explanation_hi.trim()
        ? parsed.explanation_hi.trim()
        : null;

    const suspiciousClaims = Array.isArray(parsed.suspicious_claims)
      ? parsed.suspicious_claims.filter((x): x is string => typeof x === "string" && x.trim().length > 0).slice(0, 5)
      : [];

    const verificationSuggestions = Array.isArray(parsed.verification_suggestions)
      ? parsed.verification_suggestions
          .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
          .slice(0, 5)
      : [];

    const rawCat = typeof parsed.category === "string" ? parsed.category : "General";
    const category = VALID_CATEGORIES.includes(rawCat) ? rawCat : "General";

    return {
      available: true,
      explanationEn,
      explanationHi,
      suspiciousClaims,
      verificationSuggestions,
      category,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gemini explanation service error.";
    return {
      available: false,
      explanationEn: `AI explanation service is temporarily unavailable (${message}). Review the Hugging Face model score and external fact-checks below.`,
      explanationHi:
        needsHindi
          ? "एआई व्याख्या सेवा अस्थायी रूप से अनुपलब्ध है। कृपया नीचे दिए गए मॉडल स्कोर और बाहरी तथ्य-जाँच परिणाम देखें।"
          : null,
      suspiciousClaims: [],
      verificationSuggestions: [
        "Verify the original publisher and check whether primary sources are quoted.",
        "Look for corroboration from independent news agencies.",
      ],
      category: "General",
      error: message,
    };
  }
}

export async function generateChatbotReply(params: {
  message: string;
  locale: SupportedLocale;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{ reply: string; available: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      available: false,
      reply:
        params.locale === "hi"
          ? "क्षमा करें, एआई चैटबॉट सेवा अभी अनुपलब्ध है क्योंकि सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है।"
          : "The AI Assistant is currently unavailable because GEMINI_API_KEY is not configured on the server.",
    };
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: `You are the TruthGuard AI Assistant.
Your scope is strictly limited to:
- Fake News Detection & media literacy
- Identifying Misinformation & disinformation tactics
- Fact Checking methodologies & trustworthy verification workflows
- Source Verification (checking domains, authors, reverse image search, primary citations)
- Online Safety regarding suspicious links, viral forwards, and scams

If asked about unrelated topics, politely redirect the user back to news verification, fact-checking, or online safety.
Never invent fake URLs or claim unverified facts as proven.
Respond concisely and helpfully in ${params.locale === "hi" ? "Hindi (Devanagari)" : "English"} (matching the user's language if they write in Hindi or Hinglish).`,
    });

    const formattedHistory = params.history.map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content }],
    }));

    const chat = model.startChat({ history: formattedHistory });
    const response = await chat.sendMessage(params.message);
    return {
      available: true,
      reply: response.response.text(),
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Service unavailable";
    return {
      available: false,
      reply:
        params.locale === "hi"
          ? `एआई सहायक अभी उत्तर देने में असमर्थ है (${detail})। कृपया कुछ देर बाद पुनः प्रयास करें।`
          : `I'm temporarily unable to connect to the AI service (${detail}). Please try again shortly.`,
    };
  }
}
