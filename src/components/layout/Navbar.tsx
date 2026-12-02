"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldCheck, Menu, X, Globe, LogOut, LayoutDashboard, ShieldAlert, Search } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";

export function Navbar() {
  const { locale, setLocale, user, profile, signOut } = useApp();
  const dict = getDictionary(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    setMobileOpen(false);
    router.push("/");
  };

  const navLinks = [
    { href: "/", label: dict.nav.home },
    { href: "/#features", label: dict.nav.features },
    { href: "/#how-it-works", label: dict.nav.howItWorks },
    { href: "/#about", label: dict.nav.about },
    { href: "/analyze", label: dict.nav.analyze },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 via-electric-600 to-accent-600 text-white shadow-md transition-transform group-hover:scale-105">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-navy-900">
              TruthGuard <span className="text-electric-600">AI</span>
            </span>
            <p className="hidden text-[10px] font-medium text-slate-500 sm:block">
              Verify Before You Share
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  active ? "text-electric-600" : "text-slate-600 hover:text-navy-900"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-3 md:flex">
          {/* Language Switcher */}
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "hi" : "en")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-navy-900 hover:bg-slate-100 transition"
            title="Switch Language (English / Hindi)"
          >
            <Globe className="h-3.5 w-3.5 text-electric-600" />
            <span>{locale === "en" ? "EN / हिं" : "हिं / EN"}</span>
          </button>

          {user ? (
            <>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-slate-50 transition"
              >
                <LayoutDashboard className="h-4 w-4 text-electric-600" />
                {dict.nav.dashboard}
              </Link>
              {profile?.role === "admin" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-600/10 px-3 py-1.5 text-sm font-semibold text-accent-700 hover:bg-accent-600/20 transition"
                >
                  <ShieldAlert className="h-4 w-4" />
                  {dict.nav.admin}
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-navy-800 transition"
              >
                <LogOut className="h-4 w-4" />
                {dict.nav.logout}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3.5 py-1.5 text-sm font-semibold text-navy-900 hover:bg-slate-100 transition"
              >
                {dict.nav.login}
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-gradient-to-r from-electric-600 to-accent-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95 transition"
              >
                {dict.nav.signup}
              </Link>
            </>
          )}
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "hi" : "en")}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-navy-900"
          >
            <Globe className="h-3.5 w-3.5 text-electric-600" />
            {locale.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {link.label}
              </Link>
            ))}
            <hr className="my-2 border-slate-200" />
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-slate-50"
                >
                  <LayoutDashboard className="h-4 w-4 text-electric-600" />
                  {dict.nav.dashboard}
                </Link>
                {profile?.role === "admin" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-accent-700 hover:bg-accent-50"
                  >
                    <ShieldAlert className="h-4 w-4" />
                    {dict.nav.admin}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-3 py-2 text-sm font-semibold text-white"
                >
                  <LogOut className="h-4 w-4" />
                  {dict.nav.logout}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-center text-sm font-semibold text-navy-900"
                >
                  {dict.nav.login}
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-electric-600 px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  {dict.nav.signup}
                </Link>
              </div>
            )}
            <Link
              href="/analyze"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-3 py-2.5 text-sm font-semibold text-white"
            >
              <Search className="h-4 w-4" />
              {dict.hero.analyzeBtn}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
