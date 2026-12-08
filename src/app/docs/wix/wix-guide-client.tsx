"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  LayoutTemplate,
  MousePointerClick,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";

const STEPS = [
  {
    icon: ShieldCheck,
    title: "Install Slotwise",
    body: "Connect your Wix site. You’ll land in the Slotwise dashboard with a guided popup.",
  },
  {
    icon: LayoutTemplate,
    title: "Open the Wix Editor",
    body: "From your Wix site, click Edit Site. This is where you place booking for customers.",
  },
  {
    icon: Plus,
    title: "Add → App Widgets",
    body: "In Add Elements, open App Widgets and choose Slotwise Booking — no HTML paste.",
  },
  {
    icon: MousePointerClick,
    title: "Drop, Settings, Publish",
    body: "Place the block, open Settings to auto-link your calendar, then Publish the live site.",
  },
];

export function WixGuideClient() {
  return (
    <main className="min-h-screen bg-[#f6f8fc] text-slate-900">
      <style>{`
        @keyframes wixGuideFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-6px); }
        }
        @keyframes wixGuideFadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .wix-guide-hero {
          background:
            radial-gradient(900px 420px at 12% -10%, rgba(245,158,11,.18), transparent 55%),
            radial-gradient(700px 360px at 90% 0%, rgba(14,184,148,.12), transparent 50%),
            linear-gradient(180deg, #ffffff 0%, #f6f8fc 100%);
        }
        .wix-guide-card {
          animation: wixGuideFadeUp .55s ease both;
        }
        .wix-guide-float {
          animation: wixGuideFloat 4.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .wix-guide-float, .wix-guide-card { animation: none !important; }
        }
      `}</style>

      <header className="wix-guide-hero border-b border-slate-200/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/wix" className="inline-flex items-center gap-2.5">
            <Image src="/logo.png" alt="Slotwise" width={34} height={34} className="rounded-lg" />
            <span className="text-[15px] font-extrabold tracking-tight">Slotwise</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard?wixGuide=1"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-4 py-2 text-[13px] font-bold text-white"
            >
              Open dashboard
              <ArrowRight size={14} strokeWidth={2.25} />
            </Link>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-5 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-10">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-800">
            <Sparkles size={12} strokeWidth={2.25} />
            Wix only · Setup guide
          </p>
          <h1
            className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl"
            style={{ fontFamily: "var(--font-sora), Sora, system-ui" }}
          >
            Add booking to your Wix site in minutes
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-600 sm:text-[16px]">
            Drag the Slotwise Booking block onto any page — the same simple flow as adding a form
            or gallery. Webflow installs are separate and untouched.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="https://manage.wix.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-amber-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-sm"
            >
              <LayoutTemplate size={16} strokeWidth={2.25} />
              Open Wix dashboard
              <ExternalLink size={14} strokeWidth={2.25} />
            </a>
            <Link
              href="/dashboard?wixGuide=1"
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-900"
            >
              <Wand2 size={16} strokeWidth={2.25} />
              Show in-app guide
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <article
                key={step.title}
                className="wix-guide-card rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,.04)]"
                style={{ animationDelay: `${i * 70}ms` }}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Icon size={18} strokeWidth={2.25} />
                </div>
                <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                  Step {i + 1}
                </p>
                <h2 className="mt-1 text-[17px] font-extrabold text-slate-950">{step.title}</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-slate-600">{step.body}</p>
              </article>
            );
          })}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,.04)]">
            <h2 className="text-xl font-extrabold text-slate-950">What customers see</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
              After Publish, visitors book on your live Wix page through the Slotwise calendar —
              themes, services, and hours come from your Slotwise dashboard.
            </p>
            <ul className="mt-5 space-y-3">
              {[
                "Drag-and-drop Site Widget (App Widgets)",
                "Settings panel auto-links your calendar",
                "Branding themes apply to the booking UI",
                "Dashboard stays inside Wix under Slotwise",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-[14px] text-slate-700">
                  <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={16} strokeWidth={2.25} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="wix-guide-float rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-amber-700 shadow-sm">
              <CalendarDays size={20} strokeWidth={2.25} />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-slate-950">Need the popup again?</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-slate-600">
              In your Slotwise dashboard header, click <strong>Add to Wix site</strong> anytime for
              the animated placement guide.
            </p>
            <Link
              href="/dashboard/branding"
              className="mt-5 inline-flex items-center gap-2 text-[13px] font-bold text-amber-800 hover:underline"
            >
              <Palette size={14} strokeWidth={2.25} />
              Branding & placement checklist
              <ArrowRight size={14} strokeWidth={2.25} />
            </Link>
          </div>
        </div>

        <div className="mt-12 rounded-2xl border border-slate-200 bg-slate-950 px-6 py-8 text-white sm:px-8">
          <h2 className="text-xl font-extrabold tracking-tight">Dev Center checklist</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-slate-300">
            Site Widget must be configured so owners see Slotwise Booking under Add → App Widgets.
          </p>
          <ul className="mt-4 grid gap-2 text-[13px] text-slate-200 sm:grid-cols-2">
            <li>Tag: <code className="text-amber-300">slotwise-booking</code></li>
            <li>Script: <code className="text-amber-300">/wix/slotwise-booking.js</code></li>
            <li>Settings: <code className="text-amber-300">/wix/widget/settings</code></li>
            <li>Essential: Off · Show in Add panel: On</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
