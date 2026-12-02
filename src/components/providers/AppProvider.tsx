"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { SupportedLocale, UserProfile } from "@/types";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface AppContextValue {
  locale: SupportedLocale;
  setLocale: (lang: SupportedLocale) => void;
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
  showToast: (message: string, type?: ToastType) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<SupportedLocale>("en");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshSession = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) {
      setUser(null);
      setProfile(null);
      setAuthLoading(false);
      return;
    }

    try {
      const {
        data: { user: activeUser },
      } = await supabase.auth.getUser();

      setUser(activeUser ?? null);

      if (activeUser) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", activeUser.id)
          .single();

        if (profileRow) {
          const typedProfile = profileRow as UserProfile;
          setProfile(typedProfile);
          if (typedProfile.preferred_language === "hi" || typedProfile.preferred_language === "en") {
            setLocaleState(typedProfile.preferred_language);
          }
        } else {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedLocale =
      typeof window !== "undefined" ? window.localStorage.getItem("tg_locale") : null;
    if (savedLocale === "hi" || savedLocale === "en") {
      setLocaleState(savedLocale);
    }

    refreshSession();

    const supabase = createClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      refreshSession();
    });

    return () => subscription.unsubscribe();
  }, [refreshSession]);

  const setLocale = useCallback(
    (lang: SupportedLocale) => {
      setLocaleState(lang);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("tg_locale", lang);
      }
      if (user) {
        fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferred_language: lang }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    showToast(
      locale === "hi" ? "आप सफलतापूर्वक लॉगआउट हो गए हैं।" : "You have been signed out.",
      "info"
    );
  }, [locale, showToast]);

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        user,
        profile,
        authLoading,
        refreshSession,
        signOut,
        showToast,
      }}
    >
      {children}

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl px-4 py-3 shadow-lg border backdrop-blur-md transition-all ${
              toast.type === "success"
                ? "bg-emerald-50/95 border-emerald-200 text-emerald-900"
                : toast.type === "error"
                ? "bg-rose-50/95 border-rose-200 text-rose-900"
                : "bg-white/95 border-slate-200 text-slate-900"
            }`}
          >
            {toast.type === "success" && (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            {toast.type === "error" && (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            {toast.type === "info" && (
              <Info className="w-5 h-5 text-electric-600 shrink-0 mt-0.5" />
            )}
            <p className="text-sm font-medium flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
