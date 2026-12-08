"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { openWixPlaceGuide } from "@/components/wix/wix-place-guide";

/**
 * Wix install panel — primary path is Editor App Widget (drag & drop).
 * Hidden for Webflow / Direct sites.
 */
export function WixInstallCard({ publicKey }: { publicKey: string }) {
  const [channel, setChannel] = useState<"WEBFLOW" | "WIX" | "DIRECT" | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/site/channel", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.channel) return;
        if (data.channel === "WIX" || data.channel === "DIRECT" || data.channel === "WEBFLOW") {
          setChannel(data.channel);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (channel !== "WIX") return null;

  return (
    <section className="sw-card">
      <h2 className="mb-1 text-[15px] font-extrabold">Add to Wix site (Editor block)</h2>
      <p className="mb-3 text-[13px]" style={{ color: "var(--mut)" }}>
        Customers book via the <b>Slotwise Booking</b> App Widget — drag onto the page like any Wix
        element. No HTML copy/paste. Webflow setup is separate.
      </p>

      <div
        className="mb-4 rounded-[12px] border p-3"
        style={{
          borderColor: "color-mix(in srgb, var(--ac) 35%, var(--ln))",
          background: "var(--sf)",
        }}
      >
        <p className="m-0 text-[13px] font-extrabold" style={{ color: "var(--ink)" }}>
          How to place it
        </p>
        <ol className="mb-0 mt-2 list-decimal space-y-1.5 pl-5 text-[13px]" style={{ color: "var(--mut)" }}>
          <li>
            Open the site in <b>Wix Editor</b>
          </li>
          <li>
            <b>+</b> → <b>App Widgets</b> → <b>Slotwise Booking</b>
          </li>
          <li>
            Drop on the page → widget <b>Settings</b> → <b>Publish</b>
          </li>
        </ol>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="sw-btn sw-btn-primary"
          style={{ color: "var(--on)" }}
          onClick={() => openWixPlaceGuide()}
        >
          Show placement guide
        </button>
        <Link
          href="/docs/wix"
          className="sw-btn"
          style={{ color: "var(--ink)", background: "var(--pn)" }}
          target="_blank"
        >
          Full Wix guide
        </Link>
        <a
          href={`/book/${publicKey}`}
          target="_blank"
          rel="noreferrer"
          className="sw-btn"
          style={{ color: "var(--ink)", background: "var(--pn)" }}
        >
          Preview booking
        </a>
        <em className="sw-tag">Channel: Wix</em>
      </div>
      <p className="mb-0 mt-3 text-[11.5px]" style={{ color: "var(--mut)" }}>
        Public key: <code className="text-[11px]">{publicKey}</code>
      </p>
    </section>
  );
}
