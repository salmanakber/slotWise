/**
 * Absolute API origin for in-page embeds on third-party hosts (Webflow).
 * Empty string keeps same-origin relative paths on slotwise.hindaralabs.com.
 */
export function resolvePublicApiBase(explicit?: string | null): string {
  if (explicit != null && explicit !== "") {
    return explicit.replace(/\/$/, "");
  }
  if (typeof window === "undefined") return "";
  try {
    // Production ship only — never bake localhost/loopback into widget.js (Marketplace).
    if ((window.location.hostname || "") === "slotwise.hindaralabs.com") {
      return "";
    }
  } catch {
    /* ignore */
  }
  return "https://slotwise.hindaralabs.com";
}

export function publicApiUrl(path: string, apiBase?: string | null): string {
  const base = resolvePublicApiBase(apiBase);
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}
