export type ClassificationCategory =
  | "Likely Credible"
  | "Potentially Fake"
  | "Potentially Misleading"
  | "Unverified";

export type RiskIndicator = "Low" | "Medium" | "High" | "Uncertain";

export type SupportedLocale = "en" | "hi";

export type DetectedLanguage = "en" | "hi" | "hinglish" | "unsupported";

export type UserRole = "user" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  preferred_language: SupportedLocale;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FactCheckSource {
  id?: string;
  analysis_id?: string;
  publisher_name: string;
  article_title: string | null;
  source_url: string;
  publication_date: string | null;
  matching_claim: string | null;
  fact_check_verdict: string | null;
}

export interface AnalysisResult {
  id?: string;
  user_id?: string;
  headline: string | null;
  news_text: string;
  source_url: string | null;
  detected_language: DetectedLanguage;
  language_label: string;
  language_supported: boolean;
  input_language: SupportedLocale;
  category: string;
  prediction: ClassificationCategory;
  model_confidence: number;
  risk_indicator: RiskIndicator;
  ai_explanation: string;
  ai_explanation_hi: string | null;
  explanation_status: "available" | "unavailable";
  explanation_error?: string;
  suspicious_claims: string[];
  verification_suggestions: string[];
  raw_model_scores: Record<string, number>;
  model_name: string;
  fact_check_sources: FactCheckSource[];
  fact_check_status: "found" | "none_found" | "unconfigured" | "error";
  fact_check_note?: string;
  is_saved: boolean;
  saved_to_history: boolean;
  created_at: string;
}

export interface ReportedNewsItem {
  id: string;
  user_id: string | null;
  analysis_id: string | null;
  news_headline: string;
  news_url: string | null;
  reason: string;
  description: string;
  supporting_evidence: string | null;
  status: "pending" | "under_review" | "verified_fake" | "verified_credible" | "dismissed";
  admin_notes: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
  reporter_email?: string | null;
}

export interface UserFeedbackItem {
  id: string;
  user_id: string | null;
  analysis_id: string | null;
  rating: number;
  category: string;
  comment: string;
  status: "new" | "reviewed" | "resolved";
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  user_email?: string | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "success" | "alert";
  is_read: boolean;
  link: string | null;
  created_at: string;
}

export interface PlatformSetting {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string;
}
