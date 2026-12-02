"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";

export function Footer() {
  const { locale } = useApp();
  const dict = getDictionary(locale);

  return (
    <footer className="border-t border-slate-200 bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-electric-600 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold text-white">TruthGuard AI</span>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-400">{dict.tagline}</p>
            <p className="mt-4 text-xs text-slate-500">
              TruthGuard AI provides automated AI classification and links to external fact-checkers.
              Model confidence scores indicate pattern likelihood, not definitive truth verification.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/analyze" className="hover:text-white transition">
                  {dict.nav.analyze}
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition">
                  {dict.nav.dashboard}
                </Link>
              </li>
              <li>
                <Link href="/#features" className="hover:text-white transition">
                  {dict.nav.features}
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-white transition">
                  {dict.nav.howItWorks}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white">Account</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/login" className="hover:text-white transition">
                  {dict.nav.login}
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-white transition">
                  {dict.nav.signup}
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-white transition">
                  Reset Password
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} TruthGuard AI. All rights reserved.</p>
          <p>Powered by Hugging Face, Google Gemini &amp; External Fact-Check Sources</p>
        </div>
      </div>
    </footer>
  );
}
