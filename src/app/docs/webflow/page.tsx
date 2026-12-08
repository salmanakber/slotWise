import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LEGAL_ENTITY, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/legal";
import { SLOTWISE_WIDGET_SCRIPT_VERSION } from "@/lib/widget-runtime";

export const metadata: Metadata = {
  title: "Install guide — Slotwise documentation",
  description:
    "How to install Slotwise: connect your site, place a booking calendar, Custom Code on the booking page only, plans & pricing, publish, and uninstall. Operated by Tidyflow.",
  alternates: {
    canonical: "/docs/webflow",
  },
  robots: {
    index: true,
    follow: true,
  },
};

const INSTALL_URL = "https://slotwise.hindaralabs.com/api/webflow/install";
const WIDGET_URL = `https://slotwise.hindaralabs.com/embed/widget.${SLOTWISE_WIDGET_SCRIPT_VERSION}.js`;

export default function WebflowDocsPage() {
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
          Slotwise install &amp; setup guide
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#93a4bc]">
          Slotwise is appointment booking and online scheduling for your website — operated by{" "}
          {LEGAL_ENTITY}. This guide covers what you need first, how booking is added to your pages,
          plans and pricing, and how uninstall works.
        </p>
        <p className="mt-2 text-[13px] text-[#93a4bc]">
          Last updated 8 December 2026 ·{" "}
          <Link href="/docs" className="text-[#f5a000] underline">
            All docs
          </Link>
        </p>

        <nav className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm text-[#c9d0da]">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#93a4bc]">
            On this page
          </p>
          <ul className="flex flex-col gap-1.5 [&_a]:text-[#f5a000] [&_a]:underline-offset-2 hover:[&_a]:underline">
            <li>
              <a href="#overview">1. What Slotwise does</a>
            </li>
            <li>
              <a href="#requirements">2. What you need first</a>
            </li>
            <li>
              <a href="#install">3. Install &amp; connect</a>
            </li>
            <li>
              <a href="#place">4. Place your booking calendar</a>
            </li>
            <li>
              <a href="#code">5. What code is applied to your site</a>
            </li>
            <li>
              <a href="#publish">6. Publish</a>
            </li>
            <li>
              <a href="#dashboard">7. Configure Slotwise</a>
            </li>
            <li>
              <a href="#plans">8. Plans &amp; pricing</a>
            </li>
            <li>
              <a href="#uninstall">9. Uninstall</a>
            </li>
            <li>
              <a href="#scopes">10. Permissions (OAuth scopes)</a>
            </li>
            <li>
              <a href="#support">11. Support</a>
            </li>
          </ul>
        </nav>

        <div className="mt-10 space-y-4 text-[15px] leading-relaxed text-[#c9d0da] [&_a]:text-[#f5a000] [&_a]:underline [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] [&_code]:text-[#eaf0f8] [&_h2]:mt-10 [&_h2]:scroll-mt-8 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-white [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          <h2 id="overview">1. What Slotwise does</h2>
          <p>
            Slotwise lets customers book appointments directly on your website — consultations,
            classes, beauty treatments, or professional services — without sending them to another
            site. You manage services, hours, staff, branding, reminders, and optional payments from
            one dashboard.
          </p>
          <p>
            In the Designer you place a booking calendar on the page you choose. After you Publish,
            visitors book in-page inside your design (not in an external booking iframe).
          </p>

          <h2 id="requirements">2. What you need first</h2>
          <ul>
            <li>A website you can connect and Publish.</li>
            <li>A Slotwise account (created when you install / sign in).</li>
            <li>
              Stripe Connect if you want card payments and deposits (Pro plan and above for
              deposits).
            </li>
            <li>
              Optional accounts for Google Calendar, Zoom, Microsoft, Mailchimp, Google Analytics 4,
              or Meta Pixel if you enable those integrations.
            </li>
            <li>AI Calendar Chat requires the Business or Agency plan.</li>
          </ul>

          <h2 id="install">3. Install &amp; connect</h2>
          <ol>
            <li>Install Slotwise from the Marketplace (or your Workspace Apps).</li>
            <li>
              Install URL:{" "}
              <a href={INSTALL_URL}>
                <code>{INSTALL_URL}</code>
              </a>{" "}
              (starts OAuth — not the callback URI).
            </li>
            <li>
              Approve the requested permissions. You land on <code>/install?status=connected</code>,
              then open <strong>Designer → Apps → Slotwise</strong>.
            </li>
          </ol>

          <h2 id="place">4. Place your booking calendar</h2>
          <ol>
            <li>In Design mode, select a section or container.</li>
            <li>
              In the Slotwise panel, choose layout options and click <strong>Add booking</strong>.
            </li>
            <li>
              Slotwise inserts a <strong>booking mount</strong> (a <code>div</code> with{" "}
              <code>data-slotwise-widget</code>) — <strong>not an iframe</strong>. A short
              placeholder shows on the canvas until you Publish.
            </li>
          </ol>

          <h2 id="code">5. What code is applied to your site</h2>
          <p>
            When you place booking, Slotwise applies <strong>one hosted booking script</strong>{" "}
            through Custom Code on <strong>that booking page only</strong> — not across every page of
            your site.
          </p>
          <ul>
            <li>
              Hosted runtime (versioned): <code>{WIDGET_URL}</code>
            </li>
            <li>
              Where it runs: the page where you placed the booking calendar (page-level Custom Code,
              footer).
            </li>
            <li>
              What it does: finds your booking mount and renders the calendar <strong>in-page</strong>{" "}
              inside that block. It calls Slotwise booking APIs over HTTPS. It does{" "}
              <strong>not</strong> place an externally hosted booking iframe, and it does not restyle
              your entire website. If a page has no booking mount, the script does not inject booking
              UI or global styles.
            </li>
            <li>
              Registered with Subresource Integrity (<code>integrity</code>) and{" "}
              <code>crossorigin=&quot;anonymous&quot;</code> when applied through Custom Code.
            </li>
            <li>
              Optional Google Analytics 4 or Meta Pixel scripts load only if you save those IDs in
              the dashboard.
            </li>
          </ul>

          <h2 id="publish">6. Publish</h2>
          <ul>
            <li>
              Publish from your site Publisher, or use the Slotwise panel Publish control when your
              plan allows it — always a direct click by you.
            </li>
            <li>
              Slotwise does <strong>not</strong> publish your site automatically on install or
              uninstall.
            </li>
            <li>
              After Publish, open the live booking page and confirm the calendar appears inside your
              layout.
            </li>
          </ul>

          <h2 id="dashboard">7. Configure Slotwise</h2>
          <ul>
            <li>Services / events, availability, branding &amp; themes, staff</li>
            <li>Payments (Stripe) when you want deposits or prepaid bookings (Pro+)</li>
            <li>
              Integrations: Google Calendar/Meet, Zoom, Microsoft Teams/Outlook, Mailchimp, GA4,
              Meta Pixel
            </li>
            <li>Email reminders (all plans); optional SMS (Pro+)</li>
            <li>AI Calendar Chat for visitor Q&amp;A on your live schedule (Business+)</li>
          </ul>

          <h2 id="plans">8. Plans &amp; pricing</h2>
          <p>
            All prices USD / month. Live prices:{" "}
            <Link href="/#pricing">slotwise.hindaralabs.com/#pricing</Link>.
          </p>
          <ul>
            <li>
              <strong>Free — $0/mo</strong> — 25 bookings/month, 1 staff, 2 themes, Designer booking
              calendar, email reminders. No Stripe deposits. No AI Calendar Chat.
            </li>
            <li>
              <strong>Pro — $15/mo</strong> — 500 bookings/month, up to 3 staff, 4 themes, Stripe
              deposits, SMS, analytics, buffers, import/export, online meeting options.
            </li>
            <li>
              <strong>Business — $39/mo</strong> — unlimited bookings, up to 15 staff, all 8 themes,
              everything in Pro, plus AI Calendar Chat, waitlist, capacity, featured events.
            </li>
            <li>
              <strong>Agency — $99/mo</strong> — unlimited bookings and staff, all 8 themes,
              everything in Business, multi-site / agency use, priority support.
            </li>
          </ul>
          <p>
            Stripe deposits start on Pro. AI Calendar Chat starts on Business. Slotwise does not take
            a booking commission by default; standard Stripe card processing fees still apply when
            customers pay online.
          </p>

          <h2 id="uninstall">9. Uninstall</h2>
          <ol>
            <li>
              Disconnect from the Slotwise panel (removes booking mounts on the current Designer page
              when run there) or uninstall the app from your Workspace.
            </li>
            <li>
              Slotwise deletes App-applied site-level and page-level Custom Code and revokes its
              OAuth token. Other scripts on your site are left alone.
            </li>
            <li>
              <strong>You</strong> Publish once so removal goes live. Slotwise never publishes for
              you.
            </li>
          </ol>

          <h2 id="scopes">10. Permissions (OAuth scopes)</h2>
          <ul>
            <li>
              <code>authorized_user:read</code> — identify the installer and create/link your
              Slotwise account
            </li>
            <li>
              <code>sites:read</code> / <code>sites:write</code> — link sites; publish only when you
              click Publish
            </li>
            <li>
              <code>pages:read</code> — list pages so App Custom Code can be cleaned up on uninstall
            </li>
            <li>
              <code>custom_code:read</code> / <code>custom_code:write</code> — register, apply, and
              remove the hosted booking script (including page-level Custom Code)
            </li>
          </ul>
          <p>
            We do not request <code>pages:write</code>, CMS, assets, forms, or ecommerce scopes.
          </p>

          <h2 id="support">11. Support</h2>
          <p>
            Email <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a> ({LEGAL_ENTITY}).
          </p>
          <p>
            Privacy: <Link href="/privacy">/privacy</Link> · Terms:{" "}
            <Link href="/terms">/terms</Link> · Docs home: <Link href="/docs">/docs</Link>
          </p>
        </div>

        <p className="mt-12 text-sm text-[#93a4bc]">
          <Link href="/docs" className="hover:text-white">
            ← All docs
          </Link>
          {" · "}
          <Link href="/" className="hover:text-white">
            Home
          </Link>
          {" · "}
          <Link href="/login" className="hover:text-white">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
