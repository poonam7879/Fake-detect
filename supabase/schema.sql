-- ==========================================================
-- TruthGuard AI - Supabase PostgreSQL Schema & RLS Policies
-- ==========================================================
-- Run this entire script in the Supabase SQL Editor.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------
-- Utility: Updated At Trigger
-- ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------
-- 1. Profiles Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Helper: Check if current user is an active admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

-- Security Trigger: Prevent non-admins from changing role or active status
CREATE OR REPLACE FUNCTION public.prevent_role_self_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Unauthorized: role and account status can only be modified by an administrator.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_self_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_role_self_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_role_self_escalation();

-- Auto-create profile on Supabase Auth signup (always defaults role to 'user')
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role, preferred_language)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', split_part(COALESCE(NEW.email, 'User'), '@', 1)),
    'user',
    CASE
      WHEN NEW.raw_user_meta_data ->> 'preferred_language' = 'hi' THEN 'hi'
      ELSE 'en'
    END
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.notifications (user_id, title, message, type, link)
  VALUES (
    NEW.id,
    'Welcome to TruthGuard AI',
    'Your account is ready. Start analyzing news articles, headlines, or URLs before you share.',
    'success',
    '/analyze'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------
-- 2. News Analysis Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.news_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  headline TEXT,
  news_text TEXT NOT NULL,
  source_url TEXT,
  detected_language TEXT NOT NULL DEFAULT 'en',
  input_language TEXT NOT NULL DEFAULT 'en',
  category TEXT NOT NULL DEFAULT 'General',
  prediction TEXT NOT NULL CHECK (
    prediction IN ('Likely Credible', 'Potentially Fake', 'Potentially Misleading', 'Unverified')
  ),
  model_confidence NUMERIC(5,2) NOT NULL CHECK (model_confidence >= 0 AND model_confidence <= 100),
  risk_indicator TEXT NOT NULL CHECK (risk_indicator IN ('Low', 'Medium', 'High', 'Uncertain')),
  ai_explanation TEXT NOT NULL,
  ai_explanation_hi TEXT,
  suspicious_claims JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_suggestions JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_model_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_name TEXT,
  is_saved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_analysis_user_id ON public.news_analysis(user_id);
CREATE INDEX IF NOT EXISTS idx_news_analysis_created_at ON public.news_analysis(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_analysis_prediction ON public.news_analysis(prediction);
CREATE INDEX IF NOT EXISTS idx_news_analysis_is_saved ON public.news_analysis(user_id, is_saved);

DROP TRIGGER IF EXISTS trg_news_analysis_updated_at ON public.news_analysis;
CREATE TRIGGER trg_news_analysis_updated_at
  BEFORE UPDATE ON public.news_analysis
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------
-- 3. Fact Check Sources Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fact_check_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES public.news_analysis(id) ON DELETE CASCADE,
  publisher_name TEXT NOT NULL,
  article_title TEXT,
  source_url TEXT NOT NULL,
  publication_date TEXT,
  matching_claim TEXT,
  fact_check_verdict TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fact_check_sources_analysis_id ON public.fact_check_sources(analysis_id);

DROP TRIGGER IF EXISTS trg_fact_check_sources_updated_at ON public.fact_check_sources;
CREATE TRIGGER trg_fact_check_sources_updated_at
  BEFORE UPDATE ON public.fact_check_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------
-- 4. Reported News Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reported_news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  analysis_id UUID REFERENCES public.news_analysis(id) ON DELETE SET NULL,
  news_headline TEXT NOT NULL,
  news_url TEXT,
  reason TEXT NOT NULL,
  description TEXT NOT NULL,
  supporting_evidence TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'under_review', 'verified_fake', 'verified_credible', 'dismissed')
  ),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reported_news_user_id ON public.reported_news(user_id);
CREATE INDEX IF NOT EXISTS idx_reported_news_status ON public.reported_news(status);
CREATE INDEX IF NOT EXISTS idx_reported_news_created_at ON public.reported_news(created_at DESC);

DROP TRIGGER IF EXISTS trg_reported_news_updated_at ON public.reported_news;
CREATE TRIGGER trg_reported_news_updated_at
  BEFORE UPDATE ON public.reported_news
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------
-- 5. User Feedback Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  analysis_id UUID REFERENCES public.news_analysis(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  category TEXT NOT NULL DEFAULT 'General',
  comment TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'resolved')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_feedback_user_id ON public.user_feedback(user_id);
CREATE INDEX IF NOT EXISTS idx_user_feedback_status ON public.user_feedback(status);
CREATE INDEX IF NOT EXISTS idx_user_feedback_created_at ON public.user_feedback(created_at DESC);

DROP TRIGGER IF EXISTS trg_user_feedback_updated_at ON public.user_feedback;
CREATE TRIGGER trg_user_feedback_updated_at
  BEFORE UPDATE ON public.user_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------
-- 6. Notifications Table
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success', 'alert')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id, is_read);

DROP TRIGGER IF EXISTS trg_notifications_updated_at ON public.notifications;
CREATE TRIGGER trg_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------
-- 7. Platform Settings Table (Admin Configurable)
-- ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.platform_settings (key, value, description)
VALUES
  ('allow_guest_analysis', 'true'::jsonb, 'Allow unauthenticated visitors to run live news analysis without saving history'),
  ('enable_fact_check_api', 'true'::jsonb, 'Enable external Google Fact Check Tools evidence lookup'),
  ('max_text_length', '8000'::jsonb, 'Maximum character limit for analyzed news content'),
  ('maintenance_banner', '{"enabled": false, "message": ""}'::jsonb, 'Optional platform notice banner')
ON CONFLICT (key) DO NOTHING;

-- ==========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fact_check_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reported_news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (auth.uid() = id OR public.is_admin());

-- News Analysis policies
DROP POLICY IF EXISTS "Users view own analyses or admin views all" ON public.news_analysis;
CREATE POLICY "Users view own analyses or admin views all"
  ON public.news_analysis FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users insert own analyses" ON public.news_analysis;
CREATE POLICY "Users insert own analyses"
  ON public.news_analysis FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update own analyses" ON public.news_analysis;
CREATE POLICY "Users update own analyses"
  ON public.news_analysis FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users delete own analyses" ON public.news_analysis;
CREATE POLICY "Users delete own analyses"
  ON public.news_analysis FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- Fact Check Sources policies (scoped via parent news_analysis)
DROP POLICY IF EXISTS "Users view fact checks for accessible analyses" ON public.fact_check_sources;
CREATE POLICY "Users view fact checks for accessible analyses"
  ON public.fact_check_sources FOR SELECT
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.news_analysis na
      WHERE na.id = analysis_id AND na.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users insert fact checks for own analyses" ON public.fact_check_sources;
CREATE POLICY "Users insert fact checks for own analyses"
  ON public.fact_check_sources FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.news_analysis na
      WHERE na.id = analysis_id AND na.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users delete fact checks for own analyses" ON public.fact_check_sources;
CREATE POLICY "Users delete fact checks for own analyses"
  ON public.fact_check_sources FOR DELETE
  USING (
    public.is_admin() OR EXISTS (
      SELECT 1 FROM public.news_analysis na
      WHERE na.id = analysis_id AND na.user_id = auth.uid()
    )
  );

-- Reported News policies
DROP POLICY IF EXISTS "Users view own reports or admin views all" ON public.reported_news;
CREATE POLICY "Users view own reports or admin views all"
  ON public.reported_news FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users create reports" ON public.reported_news;
CREATE POLICY "Authenticated users create reports"
  ON public.reported_news FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins update reports" ON public.reported_news;
CREATE POLICY "Admins update reports"
  ON public.reported_news FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- User Feedback policies
DROP POLICY IF EXISTS "Users view own feedback or admin views all" ON public.user_feedback;
CREATE POLICY "Users view own feedback or admin views all"
  ON public.user_feedback FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users create feedback" ON public.user_feedback;
CREATE POLICY "Authenticated users create feedback"
  ON public.user_feedback FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins update feedback" ON public.user_feedback;
CREATE POLICY "Admins update feedback"
  ON public.user_feedback FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Notifications policies
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins create notifications" ON public.notifications;
CREATE POLICY "Admins create notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin() OR auth.uid() = user_id);

-- Platform Settings policies
DROP POLICY IF EXISTS "Authenticated users read settings" ON public.platform_settings;
CREATE POLICY "Authenticated users read settings"
  ON public.platform_settings FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage settings" ON public.platform_settings;
CREATE POLICY "Admins manage settings"
  ON public.platform_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ==========================================================
-- HOW TO PROMOTE YOUR FIRST ADMIN USER:
-- After registering an account in the app, run:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin@example.com';
-- ==========================================================
