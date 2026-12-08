/**
 * In-page Slotwise booking runtime for Webflow Custom Code.
 * Finding 4: no-op without a mount; styles scoped to .slotwise-host;
 * does not mutate html/body/window globals or rewrite page iframes.
 */
import { createRoot, type Root } from "react-dom/client";
import { BookingWidget } from "@/components/widget/booking-widget";
import cssText from "./embed.generated.css";

const STYLE_ID = "slotwise-embed-css";
const APP_ORIGIN = "https://slotwise.hindaralabs.com";

/** Module-local only — do not hang flags on window (Marketplace Finding 4). */
let booted = false;
const roots = new WeakMap<Element, Root>();

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.setAttribute("data-slotwise", "scoped");
  style.textContent = cssText;
  document.head.appendChild(style);
}

function publicKeyFrom(el: Element): string | null {
  const raw =
    el.getAttribute("data-site") ||
    el.getAttribute("data-slotwise-widget") ||
    "";
  if (!raw || raw === "1") return null;
  if (/^sw_[a-zA-Z0-9]+$/.test(raw)) return raw;
  const fromBook = raw.match(/\/book\/(sw_[a-zA-Z0-9]+)/);
  return fromBook ? fromBook[1] : null;
}

/** Only strip legacy iframes inside our own mount — never scan the whole page. */
function stripLegacyIframesInHost(el: HTMLElement) {
  const frames = el.querySelectorAll("iframe");
  frames.forEach((frame) => {
    const src = frame.getAttribute("src") || "";
    if (/slotwise\.hindaralabs\.com\/book\//i.test(src) || /\/book\/sw_/i.test(src)) {
      frame.remove();
    }
  });
}

function mountOne(el: HTMLElement, apiBase: string) {
  if (el.getAttribute("data-slotwise-mounted") === "1") return;
  const publicKey = publicKeyFrom(el);
  if (!publicKey) return;

  stripLegacyIframesInHost(el);
  el.innerHTML = "";
  el.setAttribute("data-slotwise-mounted", "1");
  el.setAttribute("data-runtime-ready", "slotwise");
  el.classList.add("slotwise-host");
  el.style.setProperty("max-width", "100%", "important");
  el.style.setProperty("min-width", "0", "important");
  el.style.setProperty("box-sizing", "border-box", "important");
  el.style.setProperty("margin-left", "auto", "important");
  el.style.setProperty("margin-right", "auto", "important");

  const rootEl = document.createElement("div");
  rootEl.className = "slotwise-root";
  el.appendChild(rootEl);

  const root = createRoot(rootEl);
  roots.set(el, root);

  root.render(
    <BookingWidget publicKey={publicKey} host="inline" apiBase={apiBase} />,
  );
}

function resolveAppOrigin(): string {
  const stripWidget = (src: string) =>
    src.replace(/\/embed\/widget(?:\.[0-9]+\.[0-9]+\.[0-9]+)?\.js(?:\.map)?.*$/, "") ||
    APP_ORIGIN;
  const current = document.currentScript as HTMLScriptElement | null;
  if (current?.src) {
    return stripWidget(current.src);
  }
  const tags = document.querySelectorAll<HTMLScriptElement>(
    'script[src*="/embed/widget.js"], script[src*="/embed/widget."]',
  );
  const last = tags[tags.length - 1];
  if (last?.src) {
    return stripWidget(last.src);
  }
  return APP_ORIGIN;
}

function boot() {
  if (booted) return;

  const nodes = document.querySelectorAll<HTMLElement>("[data-slotwise-widget]");
  // Finding 4: if this page has no booking mount, change nothing (no CSS, no DOM flags).
  if (!nodes.length) return;

  booted = true;
  ensureStyles();
  const base = resolveAppOrigin();
  nodes.forEach((el) => mountOne(el, base));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
