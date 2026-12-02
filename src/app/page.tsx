"use client";

import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Sparkles,
  SearchCheck,
  Globe2,
  Database,
  Lock,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  BarChart3,
  Cpu,
  Languages,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { getDictionary } from "@/lib/i18n";

export default function LandingPage() {
  const { locale } = useApp();
  const dict = getDictionary(locale);

  const stats = [
    { label: "AI Classification Pipeline", value: "8-Step", sub: "Preprocess → Classify → Explain → Verify" },
    { label: "Language Support", value: "EN / HI", sub: "English, Hindi & Hinglish detection" },
    { label: "Fact-Check Sources", value: "Live API", sub: "Independent publisher claim reviews" },
    { label: "Serverless Security", value: "RLS + SSR", sub: "Protected Supabase & API keys" },
  ];

  const steps = [
    {
      num: "01",
      title: "Submit News Content",
      desc: "Paste an article, enter a suspicious headline, or provide a public article URL.",
      icon: FileSearch,
    },
    {
      num: "02",
      title: "AI Model Classification",
      desc: "Text is cleaned, language-detected, and evaluated by Hugging Face transformer models.",
      icon: Cpu,
    },
    {
      num: "03",
      title: "Gemini Explanation",
      desc: "Google Gemini highlights linguistic red flags, suspicious claims, and verification steps.",
      icon: Sparkles,
    },
    {
      num: "04",
      title: "External Fact-Check",
      desc: "Live lookup separates AI model predictions from verified external fact-checking publishers.",
      icon: SearchCheck,
    },
  ];

  const features = [
    {
      title: "Hugging Face Transformer Detection",
      desc: "Real server-side inference with transparent model confidence scores — never fabricated predictions.",
      icon: Cpu,
      color: "bg-electric-50 text-electric-600",
    },
    {
      title: "Gemini AI Reasoning",
      desc: "Human-readable explanations, suspicious claim extraction, and actionable verification tips.",
      icon: Sparkles,
      color: "bg-accent-500/10 text-accent-600",
    },
    {
      title: "External Fact-Check Matching",
      desc: "Matches headlines against trusted fact-checkers with publisher names, dates, and verdicts.",
      icon: Globe2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "English, Hindi & Hinglish",
      desc: "Switch UI languages anytime and analyze English, Devanagari Hindi, or Hinglish news posts.",
      icon: Languages,
      color: "bg-amber-50 text-amber-600",
    },
    {
      title: "History & Credibility Dashboard",
      desc: "Search, filter, bookmark, and export verification reports with interactive weekly analytics.",
      icon: BarChart3,
      color: "bg-sky-50 text-sky-600",
    },
    {
      title: "Community Reporting & Admin Review",
      desc: "Flag suspicious articles for administrator review with role-based access control and audit notes.",
      icon: Lock,
      color: "bg-rose-50 text-rose-600",
    },
  ];

  const whyChoose = [
    {
      title: "No Fake Scores or Invented Links",
      desc: "If an AI model or fact-check database is unreachable or has no matches, TruthGuard AI tells you honestly.",
    },
    {
      title: "Clear Separation of Evidence",
      desc: "AI model confidence is clearly distinguished from verified human fact-checking verdicts.",
    },
    {
      title: "Privacy & Row-Level Security",
      desc: "All API secrets run strictly on serverless routes, and user histories are isolated via Supabase RLS.",
    },
  ];

  return (
    <div className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="relative bg-gradient-to-b from-navy-950 via-navy-900 to-navy-800 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.28),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(124,58,237,0.22),transparent_45%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-electric-400/30 bg-electric-500/10 px-3.5 py-1.5 text-xs font-semibold text-electric-100 backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 text-electric-400" />
              <span>{dict.hero.badge}</span>
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.1]">
              {dict.hero.heading}
            </h1>

            <p className="mt-3 text-base font-semibold text-electric-400 sm:text-lg">
              {dict.tagline}
            </p>

            <p className="mt-4 max-w-2xl text-base text-slate-300 sm:text-lg leading-relaxed">
              {dict.hero.description}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/analyze"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-electric-600 to-accent-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-electric-600/30 hover:opacity-95 transition"
              >
                {dict.hero.analyzeBtn}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/15 transition"
              >
                {dict.hero.exploreBtn}
              </a>
            </div>
          </div>

          {/* Animated AI Verification Illustration */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md animate-float">
              <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-electric-500 to-accent-600 opacity-30 blur-xl" />
              <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-navy-900/90 p-6 shadow-2xl backdrop-blur-xl">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-electric-400/20 to-transparent animate-scan" />

                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Live Verification Engine
                    </span>
                  </div>
                  <span className="rounded-full bg-electric-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-electric-300">
                    EN / HI
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Sample Claim Under Analysis
                    </p>
                    <p className="mt-1 text-sm font-medium text-white">
                      &ldquo;Viral post claims national power grid shutdown scheduled tomorrow...&rdquo;
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-3">
                      <div className="flex items-center gap-1.5 text-rose-300">
                        <AlertTriangle className="h-4 w-4" />
                        <span className="text-xs font-semibold">AI Classification</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-white">Potentially Fake</p>
                      <p className="text-[11px] text-rose-200/80">Model Confidence: 84.6%</p>
                    </div>

                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3">
                      <div className="flex items-center gap-1.5 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-xs font-semibold">Fact-Check Match</span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-white">Official Debunk</p>
                      <p className="text-[11px] text-emerald-200/80">Verified Publisher</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>Linguistic &amp; Source Signals</span>
                      <span className="text-electric-400 font-semibold">Gemini Reasoning</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-electric-500 to-accent-500" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="border-b border-slate-200 bg-white py-10">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 lg:grid-cols-4 sm:px-6 lg:px-8">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 text-center sm:text-left"
            >
              <p className="text-2xl font-extrabold text-navy-900">{stat.value}</p>
              <p className="mt-1 text-sm font-semibold text-electric-600">{stat.label}</p>
              <p className="mt-1 text-xs text-slate-500">{stat.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-electric-600">
              Transparent Pipeline
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 sm:text-4xl">
              How TruthGuard AI Works
            </h2>
            <p className="mt-3 text-slate-600">
              Every submission moves through a multi-stage verification pipeline combining machine
              learning, generative reasoning, and independent fact-checking sources.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="glass-card relative rounded-2xl p-6 transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-black text-slate-200">{step.num}</span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-navy-900">{step.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-accent-600">
              Capabilities
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 sm:text-4xl">
              Built for Modern Information Integrity
            </h2>
            <p className="mt-3 text-slate-600">
              Designed for citizens, journalists, researchers, and educators who need fast, honest,
              and verifiable news analysis.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-electric-300 hover:shadow-md"
                >
                  <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${feat.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-navy-900">{feat.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why Choose TruthGuard AI & About */}
      <section id="about" className="bg-navy-900 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="text-xs font-bold uppercase tracking-widest text-electric-400">
                Why Choose TruthGuard AI
              </span>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">
                Responsible AI That Respects Evidence
              </h2>
              <p className="mt-4 text-slate-300 leading-relaxed">
                Many tools claim 100% accuracy or invent reasons. TruthGuard AI is engineered around
                scientific honesty: model predictions are framed strictly as confidence indicators,
                external fact-checks are never fabricated, and service outages are reported clearly.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/analyze"
                  className="inline-flex items-center gap-2 rounded-xl bg-electric-600 px-5 py-3 text-sm font-bold text-white hover:bg-electric-500 transition"
                >
                  Start Verifying Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition"
                >
                  Create Free Account
                </Link>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-6">
              {whyChoose.map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur-sm"
                >
                  <div className="flex items-start gap-3">
                    <Database className="mt-0.5 h-5 w-5 text-electric-400 shrink-0" />
                    <div>
                      <h3 className="font-bold text-white">{item.title}</h3>
                      <p className="mt-1 text-sm text-slate-300">{item.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
