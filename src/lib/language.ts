import type { DetectedLanguage } from "@/types";

const DEVANAGARI_REGEX = /[\u0900-\u097F]/g;
const LATIN_REGEX = /[A-Za-z]/g;
const NON_SUPPORTED_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0400-\u04FF\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF\u0980-\u09FF\u0A80-\u0AFF\u0B80-\u0BFF]/g;

const HINGLISH_MARKERS = [
  "hai",
  "hain",
  "nahi",
  "kya",
  "kaise",
  "kab",
  "kyu",
  "kyunki",
  "aaj",
  "kal",
  "bharat",
  "sarkar",
  "desh",
  "log",
  "khabar",
  "sach",
  "jhoot",
  "afwah",
  "badi",
  "dekho",
  "padho",
  "karo",
  "raha",
  "rahi",
  "rahe",
  "mein",
  "aur",
  "lekin",
  "wala",
  "wali",
  "hogaya",
  "hoga",
  "bhai",
  "dosto",
  "video",
  "viral",
];

export interface LanguageDetectionResult {
  code: DetectedLanguage;
  label: string;
  supported: boolean;
}

export function detectLanguage(text: string): LanguageDetectionResult {
  const sample = text.trim();
  if (!sample) {
    return { code: "en", label: "English", supported: true };
  }

  const devanagariMatches = sample.match(DEVANAGARI_REGEX)?.length ?? 0;
  const latinMatches = sample.match(LATIN_REGEX)?.length ?? 0;
  const unsupportedMatches = sample.match(NON_SUPPORTED_SCRIPT_REGEX)?.length ?? 0;

  if (unsupportedMatches > 10 && unsupportedMatches > devanagariMatches && unsupportedMatches > latinMatches * 0.4) {
    return {
      code: "unsupported",
      label: "Unsupported Script / Language",
      supported: false,
    };
  }

  if (devanagariMatches >= 6 && devanagariMatches >= latinMatches * 0.25) {
    return {
      code: "hi",
      label: latinMatches > 15 ? "Hindi (Mixed)" : "Hindi",
      supported: true,
    };
  }

  const tokens = sample.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let hinglishHits = 0;
  for (const token of tokens) {
    if (HINGLISH_MARKERS.includes(token)) {
      hinglishHits += 1;
    }
  }

  if (hinglishHits >= 3 || (tokens.length > 0 && hinglishHits / tokens.length >= 0.14 && hinglishHits >= 2)) {
    return {
      code: "hinglish",
      label: "Hinglish",
      supported: true,
    };
  }

  return {
    code: "en",
    label: "English",
    supported: true,
  };
}
