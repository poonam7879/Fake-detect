import { z } from "zod";

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^169\.254\./,
  /^0\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "metadata.google.internal",
  "169.254.169.254",
]);

export function validatePublicUrl(rawUrl: string): { valid: boolean; url?: URL; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "URL cannot be empty." };
  }
  if (trimmed.length > 2048) {
    return { valid: false, error: "URL exceeds maximum length." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Please enter a valid HTTP or HTTPS URL." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only HTTP and HTTPS URLs are permitted." };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    PRIVATE_IP_PATTERNS.some((pattern) => pattern.test(hostname))
  ) {
    return { valid: false, error: "Private, local, or internal network URLs are blocked for security." };
  }

  return { valid: true, url: parsed };
}

export function preprocessNewsText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const analyzeRequestSchema = z
  .object({
    newsText: z.string().max(12000, "News text is too long (max 12,000 characters).").optional().default(""),
    headline: z.string().max(400, "Headline is too long (max 400 characters).").optional().default(""),
    sourceUrl: z.string().max(2048, "URL is too long.").optional().default(""),
    uiLanguage: z.enum(["en", "hi"]).optional().default("en"),
  })
  .refine(
    (data) =>
      data.newsText.trim().length >= 10 ||
      data.headline.trim().length >= 8 ||
      data.sourceUrl.trim().length >= 10,
    {
      message: "Please provide at least a news headline, article text (min 10 chars), or a valid article URL.",
    }
  );

export const reportNewsSchema = z.object({
  analysisId: z.string().uuid().nullable().optional(),
  newsHeadline: z.string().trim().min(5, "Headline must be at least 5 characters.").max(300),
  newsUrl: z
    .string()
    .trim()
    .max(2048)
    .optional()
    .or(z.literal(""))
    .refine((val) => !val || validatePublicUrl(val).valid, {
      message: "Please provide a valid public HTTP/HTTPS URL.",
    }),
  reason: z.string().trim().min(3, "Please select a reason.").max(120),
  description: z.string().trim().min(10, "Please describe why this content is suspicious.").max(3000),
  supportingEvidence: z.string().trim().max(3000).optional().default(""),
});

export const feedbackSchema = z.object({
  analysisId: z.string().uuid().nullable().optional(),
  rating: z.number().int().min(1).max(5),
  category: z.string().trim().min(2).max(80).default("General"),
  comment: z.string().trim().min(5, "Feedback must be at least 5 characters.").max(2000),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(2, "Please enter a question.").max(1500),
  locale: z.enum(["en", "hi"]).optional().default("en"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

export const adminUpdateReportSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "under_review", "verified_fake", "verified_credible", "dismissed"]),
  adminNotes: z.string().max(2000).optional().default(""),
});

export const adminUpdateUserSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["user", "admin"]).optional(),
  isActive: z.boolean().optional(),
});

export const adminUpdateFeedbackSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "reviewed", "resolved"]),
  adminNotes: z.string().max(2000).optional().default(""),
});
