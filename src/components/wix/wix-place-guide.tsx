"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  LayoutTemplate,
  X,
} from "lucide-react";

type WixSetup = {
  isWix: boolean;
  widgetPlaced: boolean;
  publicKey?: string;
  siteName?: string;
  editorUrl?: string | null;
  sitesUrl?: string | null;
  linkSource?: "editor-urls" | "editor" | "my-sites" | null;
};

const OPEN_EVENT = "slotwise:open-wix-guide";
const MY_SITES = "https://manage.wix.com/account/websites";

export function openWixPlaceGuide() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT));
  }
}

/** Header control — Wix sites only. */
export function WixPlaceGuideButton() {
  const [visible, setVisible] = useState(false);
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/site/wix-setup", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WixSetup | null) => {
        if (cancelled || !data?.isWix) return;
        setVisible(true);
        setPlaced(Boolean(data.widgetPlaced));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => openWixPlaceGuide()}
      className="sw-btn inline-flex items-center gap-1.5"
      style={{
        color: placed ? "var(--ink)" : "var(--on)",
        background: placed ? "var(--pn)" : "var(--ac)",
        borderColor: placed ? "var(--ln)" : "var(--ac)",
      }}
      title="How to add Slotwise Booking on your Wix site"
    >
      {placed ? <CheckCircle2 size={14} strokeWidth={2.25} /> : <HelpCircle size={14} strokeWidth={2.25} />}
      <span className="hidden sm:inline">{placed ? "Wix widget help" : "Add to Wix site"}</span>
      <span className="sm:hidden">Wix</span>
    </button>
  );
}

/**
 * Animated Wix-only guide: how to drag Slotwise Booking onto the live site.
 * Uses branding CSS vars (--ac, --ink, --bg, --ln, --mut, --on, --sf, --pn).
 */
export function WixPlaceGuide() {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [setup, setSetup] = useState<WixSetup | null>(null);
  const [open, setOpen] = useState(false);
  const [entered, setEntered] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/site/wix-setup", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as WixSetup;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void load()
      .then((data) => {
        if (cancelled || !data?.isWix) return;
        setSetup(data);
        const force = search.get("welcome") === "1" || search.get("wixGuide") === "1";
        if (force || !data.widgetPlaced) setOpen(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [load, search]);

  useEffect(() => {
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  function clearQuery() {
    const next = new URLSearchParams(search.toString());
    next.delete("welcome");
    next.delete("wixGuide");
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  }

  function dismiss() {
    setOpen(false);
    clearQuery();
  }

  async function markPlaced() {
    setSaving(true);
    try {
      const res = await fetch("/api/site/wix-setup", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgetPlaced: true }),
      });
      if (res.ok) {
        setSetup((s) => (s ? { ...s, widgetPlaced: true } : s));
        setOpen(false);
        clearQuery();
      }
    } finally {
      setSaving(false);
    }
  }

  if (!setup?.isWix || !open) return null;

  const editorUrl = setup.editorUrl || setup.sitesUrl || MY_SITES;
  const isMySites = setup.linkSource === "my-sites" || editorUrl.includes("/account/");
  const primaryLabel = isMySites ? "Open My Wix Sites" : "Open Wix Editor";
  const primaryHint = isMySites
    ? "Then click Edit Site on your site"
    : "In the Editor: Add → App Widgets → Slotwise Booking";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-5"
      style={{
        background: entered
          ? "color-mix(in srgb, var(--ink) 52%, transparent)"
          : "transparent",
        transition: "background 280ms ease",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wix-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        className="relative flex h-[min(860px,100dvh)] w-full max-w-[980px] flex-col overflow-hidden border sm:h-[min(720px,92dvh)] sm:rounded-[22px]"
        style={{
          background: "var(--bg)",
          borderColor: "var(--ln)",
          color: "var(--ink)",
          boxShadow: "0 40px 100px color-mix(in srgb, var(--ink) 28%, transparent)",
          opacity: entered ? 1 : 0,
          transform: entered ? "translateY(0) scale(1)" : "translateY(18px) scale(.985)",
          transition: "opacity 320ms ease, transform 380ms cubic-bezier(.2,.8,.2,1)",
        }}
      >
        <button
          type="button"
          onClick={dismiss}
          className="absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border"
          style={{ background: "var(--pn)", borderColor: "var(--ln)", color: "var(--ink)" }}
          aria-label="Close"
        >
          <X size={16} strokeWidth={2.25} />
        </button>

        <div className="grid min-h-0 flex-1 lg:grid-cols-[1.2fr_0.9fr]">
          <div
            className="relative flex min-h-[280px] flex-col overflow-hidden border-b p-4 sm:p-5 lg:border-b-0 lg:border-r"
            style={{
              borderColor: "var(--ln)",
              background:
                "linear-gradient(165deg, color-mix(in srgb, var(--sf) 88%, var(--ac)), var(--sf))",
            }}
          >
            <WixEditorDemo />
          </div>

          <div className="flex flex-col overflow-y-auto p-6 sm:p-8">
            <p
              className="text-[11px] font-bold uppercase tracking-[0.14em]"
              style={{ color: "var(--mut)" }}
            >
              Almost done
            </p>
            <h2
              id="wix-guide-title"
              className="mt-2 text-[26px] font-extrabold leading-[1.15] tracking-tight sm:text-[30px]"
              style={{ fontFamily: "var(--font-sora), Sora, system-ui" }}
            >
              Place Slotwise on your Wix site
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed" style={{ color: "var(--mut)" }}>
              Drag <span style={{ color: "var(--ink)", fontWeight: 700 }}>Slotwise Booking</span> from
              App Widgets onto any page — then publish. No code to paste.
            </p>

            <ol className="mt-7 space-y-0">
              {[
                { t: "Open the Editor", d: isMySites ? "From My Sites, click Edit Site." : "Use the button below to jump in." },
                { t: "Add → App Widgets", d: "Find Slotwise Booking in the left panel." },
                { t: "Drop & publish", d: "Place it on the page, open Settings once, then Publish." },
              ].map((step, i) => (
                <li
                  key={step.t}
                  className="relative flex gap-4 pb-5 last:pb-0"
                >
                  {i < 2 ? (
                    <span
                      className="absolute left-[15px] top-8 h-[calc(100%-20px)] w-px"
                      style={{ background: "var(--ln)" }}
                      aria-hidden
                    />
                  ) : null}
                  <span
                    className="relative z-[1] flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold"
                    style={{
                      background: "color-mix(in srgb, var(--ac) 16%, var(--bg))",
                      color: "var(--ink)",
                      border: "1px solid color-mix(in srgb, var(--ac) 30%, var(--ln))",
                    }}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <div className="text-[14px] font-extrabold">{step.t}</div>
                    <p className="mt-0.5 text-[13px] leading-relaxed" style={{ color: "var(--mut)" }}>
                      {step.d}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-auto flex flex-col gap-2.5 pt-8">
              <a
                href={editorUrl}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3.5 text-[15px] font-extrabold transition-transform duration-200 hover:scale-[1.01] active:scale-[0.99]"
                style={{ background: "var(--ac)", color: "var(--on)" }}
              >
                <LayoutTemplate size={17} strokeWidth={2.25} />
                {primaryLabel}
                <ExternalLink size={14} strokeWidth={2.25} className="opacity-80" />
              </a>
              <p className="text-center text-[12px]" style={{ color: "var(--mut)" }}>
                {primaryHint}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void markPlaced()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-[14px] border px-4 py-2.5 text-sm font-bold"
                  style={{ background: "var(--pn)", borderColor: "var(--ln)", color: "var(--ink)" }}
                >
                  <CheckCircle2 size={15} strokeWidth={2.25} />
                  {saving ? "Saving…" : "I’ve added the widget"}
                </button>
                <a
                  href="/docs/wix"
                  className="inline-flex items-center justify-center rounded-[14px] border px-4 py-2.5 text-sm font-bold"
                  style={{ background: "var(--bg)", borderColor: "var(--ln)", color: "var(--ink)" }}
                >
                  Full guide
                </a>
              </div>
              <button
                type="button"
                onClick={dismiss}
                className="pt-1 text-[12px] font-semibold underline-offset-2 hover:underline"
                style={{ color: "var(--mut)" }}
              >
                Remind me later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Full Editor mock with a smooth grab → drag → drop loop. */
function WixEditorDemo() {
  return (
    <div className="sw-wix-stage relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[16px] border"
      style={{
        borderColor: "color-mix(in srgb, var(--ln) 80%, transparent)",
        background: "var(--bg)",
        boxShadow: "0 24px 48px color-mix(in srgb, var(--ink) 12%, transparent)",
      }}
    >
      <style>{`
        .sw-wix-stage .bar {
          height: 40px; display:flex; align-items:center; gap:8px; padding:0 12px;
          border-bottom:1px solid var(--ln);
          background: color-mix(in srgb, var(--sf) 70%, var(--bg));
        }
        .sw-wix-stage .dot { width:9px; height:9px; border-radius:50%; }
        .sw-wix-stage .body {
          display:grid; grid-template-columns: 132px 1fr; flex:1; min-height:0;
          background: color-mix(in srgb, var(--sf) 40%, var(--bg));
        }
        .sw-wix-stage .rail {
          border-right:1px solid var(--ln); padding:12px 10px;
          background: var(--bg); position:relative; overflow:hidden;
        }
        .sw-wix-stage .rail-label {
          font-size:9px; font-weight:800; letter-spacing:.13em; text-transform:uppercase;
          color: var(--mut); margin-bottom:10px;
        }
        .sw-wix-stage .ghost-slot {
          height: 72px; border-radius:10px; border:1px dashed color-mix(in srgb, var(--mut) 35%, var(--ln));
          background: color-mix(in srgb, var(--sf) 50%, var(--bg));
          animation: swGhostSlot 6.4s ease-in-out infinite;
        }
        .sw-wix-stage .canvas {
          position:relative; padding:16px; overflow:hidden;
          display:flex; align-items:center; justify-content:center;
        }
        .sw-wix-stage .page {
          width:100%; max-width:340px; min-height:210px; border-radius:14px;
          border:1px solid var(--ln); background: var(--bg); position:relative; overflow:hidden;
          box-shadow: 0 10px 30px color-mix(in srgb, var(--ink) 6%, transparent);
        }
        .sw-wix-stage .page-hero {
          height: 52px; margin:14px 14px 0; border-radius:8px;
          background: linear-gradient(90deg, color-mix(in srgb, var(--mut) 12%, var(--bg)), color-mix(in srgb, var(--mut) 6%, var(--bg)));
        }
        .sw-wix-stage .page-lines { padding: 12px 14px 16px; display:grid; gap:7px; }
        .sw-wix-stage .page-lines i {
          display:block; height:6px; border-radius:3px;
          background: color-mix(in srgb, var(--mut) 14%, var(--bg));
        }
        .sw-wix-stage .page-lines i:nth-child(1) { width:72%; }
        .sw-wix-stage .page-lines i:nth-child(2) { width:54%; }
        .sw-wix-stage .dropzone {
          margin: 0 14px 14px; height: 96px; border-radius:12px;
          border: 1.5px dashed color-mix(in srgb, var(--mut) 40%, var(--ln));
          display:grid; place-items:center; position:relative; overflow:hidden;
          animation: swDropzone 6.4s ease-in-out infinite;
        }
        .sw-wix-stage .dropzone span {
          font-size:10px; font-weight:600; color: var(--mut);
          animation: swDropHint 6.4s ease-in-out infinite;
        }
        .sw-wix-stage .widget {
          width: 108px; border-radius:11px; padding:9px 10px;
          background: linear-gradient(155deg, color-mix(in srgb, var(--ac) 18%, var(--bg)), var(--bg));
          border: 1px solid color-mix(in srgb, var(--ac) 32%, var(--ln));
          box-shadow: 0 10px 24px color-mix(in srgb, var(--ink) 10%, transparent);
          position:absolute; z-index:4; pointer-events:none;
          animation: swWidgetFlight 6.4s cubic-bezier(.45,.05,.2,1) infinite;
        }
        .sw-wix-stage .widget strong {
          display:block; font-size:10px; font-weight:800; color: var(--ink); letter-spacing:-.01em;
        }
        .sw-wix-stage .widget em {
          display:block; margin-top:2px; font-size:8px; font-style:normal; color: var(--mut);
        }
        .sw-wix-stage .cal {
          display:grid; grid-template-columns: repeat(7,1fr); gap:2.5px; margin-top:7px;
        }
        .sw-wix-stage .cal b {
          display:block; height:5px; border-radius:1.5px;
          background: color-mix(in srgb, var(--ac) 20%, var(--ln)); font-size:0;
        }
        .sw-wix-stage .cal b.on { background: var(--ac); }
        .sw-wix-stage .done {
          position:absolute; right:10px; top:10px; z-index:5;
          font-size:9px; font-weight:800; padding:4px 8px; border-radius:999px;
          background: color-mix(in srgb, var(--ac) 16%, var(--bg));
          color: var(--ink); border: 1px solid color-mix(in srgb, var(--ac) 28%, var(--ln));
          opacity:0; animation: swDone 6.4s ease infinite;
        }
        .sw-wix-stage .cursor {
          position:absolute; width:16px; height:16px; z-index:6; pointer-events:none;
          animation: swCursor 6.4s cubic-bezier(.4,0,.2,1) infinite;
        }
        .sw-wix-stage .cursor svg { display:block; filter: drop-shadow(0 2px 3px color-mix(in srgb, var(--ink) 25%, transparent)); }
        .sw-wix-stage .cursor .press {
          position:absolute; inset:-6px; border-radius:50%;
          border: 2px solid color-mix(in srgb, var(--ac) 55%, transparent);
          opacity:0; animation: swPress 6.4s ease infinite;
        }
        @keyframes swGhostSlot {
          0%, 22% { opacity:1; }
          30%, 88% { opacity:.28; }
          100% { opacity:1; }
        }
        @keyframes swCursor {
          0%   { left: 18px; top: 92px; transform: translate(0,0) rotate(0deg); }
          14%  { left: 28px; top: 108px; }
          22%  { left: 34px; top: 118px; transform: translate(0,0) scale(.94); }
          28%  { left: 34px; top: 118px; transform: translate(2px,2px) scale(.9); }
          52%  { left: calc(50% + 40px); top: calc(50% + 28px); transform: translate(0,0) scale(1); }
          62%  { left: calc(50% + 48px); top: calc(50% + 36px); }
          78%, 100% { left: calc(50% + 90px); top: calc(72%); transform: translate(0,0); }
        }
        @keyframes swPress {
          0%, 20% { opacity:0; transform: scale(.6); }
          24%, 30% { opacity:.7; transform: scale(1); }
          36%, 100% { opacity:0; transform: scale(1.3); }
        }
        @keyframes swWidgetFlight {
          0%, 26% {
            left: 12px; top: 98px; width:108px; opacity:1;
            transform: translate(0,0) scale(1) rotate(0deg);
          }
          28% {
            left: 12px; top: 98px; opacity:1;
            transform: translate(0,-2px) scale(1.04) rotate(-1deg);
          }
          54% {
            left: calc(50% + 8px); top: calc(50% + 8px); width: 150px; opacity:1;
            transform: translate(0,0) scale(1.02) rotate(1.5deg);
          }
          64% {
            left: calc(50% - 75px); top: calc(58%); width: 150px; opacity:1;
            transform: translate(0,0) scale(1) rotate(0deg);
          }
          88% {
            left: calc(50% - 75px); top: calc(58%); width: 150px; opacity:1;
            transform: translate(0,0) scale(1) rotate(0deg);
          }
          96%, 100% {
            left: 12px; top: 98px; width:108px; opacity:0;
            transform: translate(0,0) scale(.96);
          }
        }
        @keyframes swDropzone {
          0%, 48% {
            border-color: color-mix(in srgb, var(--mut) 40%, var(--ln));
            background: transparent;
          }
          54%, 70% {
            border-color: var(--ac);
            background: color-mix(in srgb, var(--ac) 7%, transparent);
          }
          78%, 100% {
            border-style: solid;
            border-color: color-mix(in srgb, var(--ac) 35%, var(--ln));
            background: color-mix(in srgb, var(--ac) 5%, var(--bg));
          }
        }
        @keyframes swDropHint {
          0%, 58% { opacity: .85; }
          64%, 100% { opacity: 0; }
        }
        @keyframes swDone {
          0%, 66% { opacity:0; transform: translateY(-6px); }
          72%, 90% { opacity:1; transform: translateY(0); }
          100% { opacity:0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .sw-wix-stage .ghost-slot,
          .sw-wix-stage .dropzone,
          .sw-wix-stage .dropzone span,
          .sw-wix-stage .widget,
          .sw-wix-stage .done,
          .sw-wix-stage .cursor,
          .sw-wix-stage .cursor .press { animation: none !important; }
          .sw-wix-stage .widget {
            left: calc(50% - 75px) !important; top: calc(58%) !important;
            width:150px !important; opacity:1 !important; transform:none !important;
          }
          .sw-wix-stage .done { opacity:1 !important; }
          .sw-wix-stage .cursor { display:none; }
        }
      `}</style>

      <div className="bar">
        <i className="dot" style={{ background: "#ff5f57" }} />
        <i className="dot" style={{ background: "#febc2e" }} />
        <i className="dot" style={{ background: "#28c840" }} />
        <span className="ml-2 text-[11px] font-semibold" style={{ color: "var(--mut)" }}>
          Wix Editor
        </span>
      </div>

      <div className="body relative">
        <div className="rail">
          <div className="rail-label">App Widgets</div>
          <div className="ghost-slot" />
        </div>

        <div className="canvas">
          <div className="page">
            <div className="page-hero" />
            <div className="page-lines">
              <i />
              <i />
              <i style={{ width: "40%" }} />
            </div>
            <div className="dropzone">
              <span>Drop here</span>
            </div>
            <div className="done">Added</div>
          </div>
        </div>

        <div className="widget" aria-hidden>
          <strong>Slotwise Booking</strong>
          <em>Calendar widget</em>
          <div className="cal">
            {Array.from({ length: 14 }).map((_, i) => (
              <b key={i} className={i === 8 || i === 9 ? "on" : undefined} />
            ))}
          </div>
        </div>

        <div className="cursor" aria-hidden>
          <span className="press" />
          <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
            <path
              d="M1.2 1.1l13.2 7.1-5.9 1.5 2.4 6.3-2.6 1-2.5-6.5L1.2 14.8V1.1z"
              fill="var(--bg)"
              stroke="var(--ink)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
