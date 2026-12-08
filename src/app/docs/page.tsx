import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LEGAL_ENTITY, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Documentation — Slotwise",
  description:
    "Slotwise docs: install guides, plans & pricing, what code is applied to your site, and how to get support.",
  alternates: {
    canonical: "/docs",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function DocsIndexPage() {
  return (
    <main className="min-h-screen bg-[#0a1018] text-[#eaf0f8]">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <Link href="/" className="mb-10 inline-flex items-center gap-3">
          <Image src="/logo.png" alt="Slotwise" width={36} height={36} className="rounded-lg" />
          <span className="font-extrabold">Slotwise</span>
        </Link>

        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#f5a000]">
          Documentation
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Slotwise help center
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#93a4bc]">
          Appointment booking and online scheduling for modern websites — operated by {LEGAL_ENTITY}.
          Choose a guide below, or jump straight into plans and support.
        </p>

        <div className="mt-10 grid gap-4">
          <Link
            href="/docs/webflow"
            className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-[#f5a000]/40 hover:bg-white/[0.06]"
          >
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#f5a000]">
              Primary guide
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-white">Install &amp; setup guide</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#93a4bc]">
              Connect your site, place a booking calendar, understand Custom Code, publish, plans,
              and uninstall — everything Marketplace reviewers and site owners need.
            </p>
          </Link>

          <Link
            href="/#pricing"
            className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-white/20"
          >
            <h2 className="text-lg font-extrabold text-white">Plans &amp; pricing</h2>
            <p className="mt-2 text-[14px] text-[#93a4bc]">
              Free $0 · Pro $15 · Business $39 · Agency $99 — bookings, staff, themes, and feature
              gates.
            </p>
          </Link>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h2 className="text-lg font-extrabold text-white">Support</h2>
            <p className="mt-2 text-[14px] text-[#93a4bc]">
              Email{" "}
              <a className="text-[#f5a000] underline" href={SUPPORT_MAILTO}>
                {SUPPORT_EMAIL}
              </a>{" "}
              ({LEGAL_ENTITY}).
            </p>
            <p className="mt-2 text-[14px] text-[#93a4bc]">
              <Link href="/privacy" className="text-[#f5a000] underline">
                Privacy
              </Link>
              {" · "}
              <Link href="/terms" className="text-[#f5a000] underline">
                Terms
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-12 text-sm text-[#93a4bc]">
          <Link href="/" className="hover:text-white">
            ← Back home
          </Link>
        </p>
      </div>
    </main>
  );
}
