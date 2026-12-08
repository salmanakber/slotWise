/**
 * Webflow Hybrid App helpers.
 * Credentials can come from platform admin settings or env.
 */

import { getPlatformSecrets } from "@/lib/platform-config";
import {
  SLOTWISE_WIDGET_SCRIPT_NAME,
  SLOTWISE_WIDGET_SCRIPT_VERSION,
  slotwiseWidgetUrl,
  slotwiseWidgetVersionedFilename,
} from "@/lib/widget-runtime";

export {
  SLOTWISE_WIDGET_SCRIPT_NAME,
  SLOTWISE_WIDGET_SCRIPT_VERSION,
  slotwiseWidgetUrl,
} from "@/lib/widget-runtime";

const WEBFLOW_AUTH = "https://webflow.com/oauth/authorize";
const WEBFLOW_TOKEN = "https://api.webflow.com/oauth/access_token";
const WEBFLOW_API = "https://api.webflow.com/v2";

export type WebflowAccessToken = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type: string;
};

export type WebflowSiteSummary = {
  id: string;
  displayName?: string;
  shortName?: string;
  timeZone?: string;
};

export type WebflowAuthorizedUser = {
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

/** Canonical public app origin — never trust request Host for OAuth redirects. */
export function appOrigin() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "https://slotwise.hindaralabs.com";
  const origin = raw.replace(/\/$/, "");
  // Guard: a local `next build` can bake localhost into NEXT_PUBLIC_* — never use it in prod.
  if (
    process.env.NODE_ENV === "production" &&
    (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
      origin.includes("localhost"))
  ) {
    return "https://slotwise.hindaralabs.com";
  }
  return origin;
}

export function webflowRedirectUri() {
  return (
    process.env.WEBFLOW_REDIRECT_URI?.trim().replace(/\/$/, "") ||
    `${appOrigin()}/api/webflow/callback`
  );
}

export function webflowScopes() {
  // Only scopes invoked by documented API calls (least privilege).
  // pages:write is NOT required — page Custom Code delete uses custom_code:write.
  return [
    "authorized_user:read",
    "sites:read",
    "sites:write",
    "pages:read",
    "custom_code:read",
    "custom_code:write",
  ].join(" ");
}

/** Deep-link into Designer for a site (preferred after install). */
export function webflowDesignerUrl(webflowSiteId: string | null | undefined) {
  if (!webflowSiteId) return "https://webflow.com/dashboard?workspace=";
  return `https://webflow.com/design/${encodeURIComponent(webflowSiteId)}`;
}

/**
 * Opens Designer with the Slotwise extension already launched (Hybrid App deep link).
 * Format: https://<shortName>.design.webflow.com?app=<clientId>
 * @see https://developers.webflow.com/apps/deep-linking
 */
export function webflowDesignerAppUrl(input: {
  shortName?: string | null;
  webflowSiteId?: string | null;
  clientId?: string | null;
}) {
  const short = input.shortName?.trim();
  const clientId = input.clientId?.trim();
  if (short && clientId) {
    return `https://${encodeURIComponent(short)}.design.webflow.com?app=${encodeURIComponent(clientId)}`;
  }
  if (short) {
    return `https://${encodeURIComponent(short)}.design.webflow.com`;
  }
  return webflowDesignerUrl(input.webflowSiteId);
}

/** Marketplace Install URL — send site owners here (no Slotwise login). */
export function webflowMarketplaceInstallUrl() {
  return `${appOrigin()}/api/webflow/install`;
}

export async function webflowConfigured() {
  const secrets = await getPlatformSecrets();
  return Boolean(
    secrets.webflowClientId?.trim() &&
      secrets.webflowClientSecret?.trim() &&
      webflowRedirectUri(),
  );
}

export async function getWebflowAuthorizeUrl(state: string) {
  const secrets = await getPlatformSecrets();
  const clientId = secrets.webflowClientId?.trim();
  const redirectUri = webflowRedirectUri();
  if (!clientId || !redirectUri) {
    throw new Error("Webflow client ID / WEBFLOW_REDIRECT_URI missing");
  }

  const url = new URL(WEBFLOW_AUTH);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", webflowScopes());
  url.searchParams.set("state", state);
  return url.toString();
}

async function postToken(body: Record<string, string>, asForm: boolean) {
  const res = await fetch(WEBFLOW_TOKEN, {
    method: "POST",
    headers: {
      "Content-Type": asForm ? "application/x-www-form-urlencoded" : "application/json",
      accept: "application/json",
    },
    body: asForm ? new URLSearchParams(body).toString() : JSON.stringify(body),
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

/**
 * Exchange auth code for access token.
 * Tries JSON (with + without redirect_uri) then form-urlencoded — Webflow clients vary.
 */
export async function exchangeWebflowCode(code: string) {
  const secrets = await getPlatformSecrets();
  const client_id = secrets.webflowClientId?.trim() || "";
  const client_secret = secrets.webflowClientSecret?.trim() || "";
  const redirect_uri = webflowRedirectUri();

  if (!client_id || !client_secret) {
    throw new Error("Webflow Client ID/Secret not configured in Platform → Settings");
  }

  const attempts: Array<{ label: string; body: Record<string, string>; asForm: boolean }> = [
    {
      label: "json+redirect",
      asForm: false,
      body: {
        client_id,
        client_secret,
        code,
        grant_type: "authorization_code",
        redirect_uri,
      },
    },
    {
      label: "json",
      asForm: false,
      body: { client_id, client_secret, code, grant_type: "authorization_code" },
    },
    {
      label: "form+redirect",
      asForm: true,
      body: {
        client_id,
        client_secret,
        code,
        grant_type: "authorization_code",
        redirect_uri,
      },
    },
    {
      label: "form",
      asForm: true,
      body: { client_id, client_secret, code, grant_type: "authorization_code" },
    },
  ];

  const errors: string[] = [];
  for (const attempt of attempts) {
    const result = await postToken(attempt.body, attempt.asForm);
    if (result.ok) {
      try {
        return JSON.parse(result.text) as WebflowAccessToken;
      } catch {
        errors.push(`${attempt.label}: invalid JSON`);
        continue;
      }
    }
    errors.push(`${attempt.label}:${result.status}:${result.text.slice(0, 180)}`);
  }

  throw new Error(
    `Webflow token exchange failed. Check Client ID/Secret and that Redirect URI is exactly ${redirect_uri}. Details: ${errors.join(" | ")}`,
  );
}

async function wfGet<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${WEBFLOW_API}${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      accept: "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Webflow API ${path} failed: ${text}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchWebflowAuthorizedUser(accessToken: string) {
  try {
    const data = await wfGet<{
      id?: string;
      email?: string;
      firstName?: string;
      lastName?: string;
    }>("/token/authorized_by", accessToken);
    return data as WebflowAuthorizedUser;
  } catch {
    return null;
  }
}

export async function fetchWebflowSites(accessToken: string) {
  try {
    const data = await wfGet<{ sites?: WebflowSiteSummary[] }>("/sites", accessToken);
    return data.sites ?? [];
  } catch {
    return [] as WebflowSiteSummary[];
  }
}

type RegisteredScript = {
  id?: string;
  displayName?: string;
  hostedLocation?: string;
  version?: string;
  integrityHash?: string;
};

type AppliedScript = {
  id: string;
  location?: "header" | "footer";
  version?: string;
};

/**
 * Register hosted widget.js (SRI) and apply it site-wide via Custom Code API.
 * Uninstall purges this via deleteSiteCustomCode / deleteAllPageCustomCode.
 * @see https://developers.webflow.com/data/docs/working-with-custom-code
 */
export async function registerHostedWidgetScript(accessToken: string, siteId: string) {
  const appUrl = appOrigin();
  // Versioned immutable URL — never point Custom Code / SRI at /embed/widget.js
  const hostedLocation = slotwiseWidgetUrl(appUrl);

  // Prefer on-disk bytes (same bytes as review ZIP) so SRI matches before CDN catch-up
  let body: Buffer;
  try {
    const { readFileSync } = await import("fs");
    const { join } = await import("path");
    body = readFileSync(join(process.cwd(), "public", "embed", slotwiseWidgetVersionedFilename()));
  } catch {
    const fileRes = await fetch(hostedLocation);
    if (!fileRes.ok) throw new Error("Could not fetch versioned widget.js for integrity hash");
    body = Buffer.from(await fileRes.arrayBuffer());
  }
  const { createHash } = await import("crypto");
  const integrityHash = `sha256-${createHash("sha256").update(body).digest("base64")}`;

  const res = await fetch(`${WEBFLOW_API}/sites/${siteId}/registered_scripts/hosted`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      hostedLocation,
      integrityHash,
      canCopy: false,
      version: SLOTWISE_WIDGET_SCRIPT_VERSION,
      displayName: SLOTWISE_WIDGET_SCRIPT_NAME,
    }),
  });

  if (res.ok) {
    return { ...((await res.json()) as RegisteredScript), integrityHash };
  }

  // Same version already registered — reuse only if integrity still matches live bytes
  const listed = await listRegisteredScripts(accessToken, siteId);
  const existing = listed.find(
    (s) =>
      (s.hostedLocation === hostedLocation ||
        s.displayName === SLOTWISE_WIDGET_SCRIPT_NAME ||
        (s.id && s.id.toLowerCase().includes("slotwise"))) &&
      s.version === SLOTWISE_WIDGET_SCRIPT_VERSION,
  );
  if (existing?.id && (!existing.integrityHash || existing.integrityHash === integrityHash)) {
    return { ...existing, integrityHash };
  }

  // Integrity/version drift — register under a unique patch version so Webflow gets new SRI
  const patchVersion = `${SLOTWISE_WIDGET_SCRIPT_VERSION}-${Date.now().toString(36).slice(-4)}`;
  const retry = await fetch(`${WEBFLOW_API}/sites/${siteId}/registered_scripts/hosted`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      hostedLocation,
      integrityHash,
      canCopy: false,
      version: patchVersion,
      displayName: SLOTWISE_WIDGET_SCRIPT_NAME,
    }),
  });
  if (retry.ok) {
    return { ...((await retry.json()) as RegisteredScript), integrityHash, version: patchVersion };
  }

  const text = await res.text();
  const retryText = await retry.text();
  throw new Error(`Register script failed: ${text} | retry: ${retryText}`);
}

export async function listRegisteredScripts(accessToken: string, siteId: string) {
  try {
    const data = await wfGet<{ registeredScripts?: RegisteredScript[]; scripts?: RegisteredScript[] }>(
      `/sites/${siteId}/registered_scripts`,
      accessToken,
    );
    return data.registeredScripts || data.scripts || [];
  } catch {
    return [] as RegisteredScript[];
  }
}

export async function getSiteCustomCode(accessToken: string, siteId: string) {
  try {
    const data = await wfGet<{ scripts?: AppliedScript[] }>(`/sites/${siteId}/custom_code`, accessToken);
    return data.scripts || [];
  } catch {
    return [] as AppliedScript[];
  }
}

export async function getPageCustomCode(accessToken: string, pageId: string) {
  try {
    const data = await wfGet<{ scripts?: AppliedScript[] }>(
      `/pages/${pageId}/custom_code`,
      accessToken,
    );
    return data.scripts || [];
  } catch {
    return [] as AppliedScript[];
  }
}

/**
 * Marketplace Finding 4: do NOT apply widget.js site-wide (loads on every page).
 * Clear any prior site-level Slotwise apply; script is registered but only applied per page.
 */
export async function clearSiteLevelWidgetCustomCode(
  accessToken: string,
  webflowSiteId: string,
) {
  const existing = await getSiteCustomCode(accessToken, webflowSiteId);
  if (!existing.length) return { cleared: false };

  const listed = await listRegisteredScripts(accessToken, webflowSiteId);
  const slotwiseIds = new Set(
    listed
      .filter(
        (s) =>
          s.displayName === SLOTWISE_WIDGET_SCRIPT_NAME ||
          (s.hostedLocation && /\/embed\/widget/i.test(s.hostedLocation)) ||
          (s.id && s.id.toLowerCase().includes("slotwise")),
      )
      .map((s) => s.id)
      .filter(Boolean) as string[],
  );

  const kept = existing.filter((s) => !slotwiseIds.has(s.id));
  if (kept.length === existing.length) return { cleared: false };

  const res = await fetch(`${WEBFLOW_API}/sites/${webflowSiteId}/custom_code`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({ scripts: kept }),
  });
  if (!res.ok) {
    // Fallback: wipe site-level App scripts entirely
    await fetch(`${WEBFLOW_API}/sites/${webflowSiteId}/custom_code`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}`, accept: "application/json" },
    }).catch(() => null);
  }
  return { cleared: true };
}

/**
 * Register widget.js and apply it to a single page (footer).
 * Finding 4: script must load only on pages that need the booking mount.
 */
export async function ensureWidgetCustomCode(
  accessToken: string,
  webflowSiteId: string,
  opts?: { pageId?: string | null },
) {
  const registered = await registerHostedWidgetScript(accessToken, webflowSiteId);
  const scriptId = registered.id;
  if (!scriptId) throw new Error("Registered script missing id");
  const version = registered.version || SLOTWISE_WIDGET_SCRIPT_VERSION;

  // Always strip site-wide apply so non-booking pages stop loading the runtime
  await clearSiteLevelWidgetCustomCode(accessToken, webflowSiteId);

  const pageId = opts?.pageId?.trim() || null;
  if (!pageId) {
    return {
      scriptId,
      version,
      hostedLocation: slotwiseWidgetUrl(appOrigin()),
      integrityHash: registered.integrityHash || null,
      scope: "registered_only" as const,
      pageId: null,
      note: "Script registered. Pass pageId to apply on the booking page only.",
    };
  }

  const existing = await getPageCustomCode(accessToken, pageId);
  const others = existing.filter((s) => s.id !== scriptId);
  const scripts: AppliedScript[] = [
    ...others,
    { id: scriptId, location: "footer", version },
  ];

  const res = await fetch(`${WEBFLOW_API}/pages/${pageId}/custom_code`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({ scripts }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Apply page custom code failed: ${text}`);
  }

  return {
    scriptId,
    version,
    hostedLocation: slotwiseWidgetUrl(appOrigin()),
    integrityHash: registered.integrityHash || null,
    scope: "page" as const,
    pageId,
  };
}

/** Script tag + mount node for Marketplace runtime tests (SRI required). */
export function widgetInstallSnippet(publicKey: string) {
  const appUrl = appOrigin();
  const src = slotwiseWidgetUrl(appUrl);
  let integrity = "";
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { readFileSync } = require("fs") as typeof import("fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createHash } = require("crypto") as typeof import("crypto");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { join } = require("path") as typeof import("path");
    const body = readFileSync(join(process.cwd(), "public/embed", slotwiseWidgetVersionedFilename()));
    integrity = `sha256-${createHash("sha256").update(body).digest("base64")}`;
  } catch {
    integrity = "";
  }
  const script = integrity
    ? `<script src="${src}" integrity="${integrity}" crossorigin="anonymous"></script>`
    : `<script src="${src}" crossorigin="anonymous"></script>`;
  return `${script}\n<div data-slotwise-widget data-site="${publicKey}"></div>`;
}
