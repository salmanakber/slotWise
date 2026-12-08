/**
 * Wix App helpers (Phase 3). Parallel to src/lib/webflow.ts — do not import Webflow OAuth here.
 * Install flow: external app-installer → callback (instanceId) → oauth2 client_credentials token.
 */

import { createHmac, timingSafeEqual } from "crypto";
import { getPlatformSecrets } from "@/lib/platform-config";

const WIX_APP_INSTALLER = "https://www.wix.com/app-installer";
const WIX_OAUTH_TOKEN = "https://www.wixapis.com/oauth2/token";
const WIX_API = "https://www.wixapis.com";

export type WixAccessToken = {
  access_token: string;
  token_type?: string;
  expires_in?: number;
};

export type WixSiteProperties = {
  siteDisplayName?: string | null;
  timeZone?: string | null;
};

/** Re-export origin helper locally so Wix routes need not import webflow.ts. */
export function appOrigin() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "https://slotwise.hindaralabs.com";
  const origin = raw.replace(/\/$/, "");
  if (
    process.env.NODE_ENV === "production" &&
    (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
      origin.includes("localhost"))
  ) {
    return "https://slotwise.hindaralabs.com";
  }
  return origin;
}

export function wixRedirectUri() {
  return (
    process.env.WIX_REDIRECT_URI?.trim().replace(/\/$/, "") ||
    `${appOrigin()}/api/wix/callback`
  );
}

export async function wixConfigured() {
  const secrets = await getPlatformSecrets();
  return Boolean(secrets.wixAppId?.trim() && secrets.wixAppSecret?.trim());
}

/** PEM must have real newlines; single-line paste often collapses them to spaces. */
export function normalizeWixPublicKey(raw: string) {
  let pem = raw.trim().replace(/\\n/g, "\n");
  if (!pem) return "";
  if (!pem.includes("BEGIN PUBLIC KEY")) {
    pem = `-----BEGIN PUBLIC KEY-----\n${pem}\n-----END PUBLIC KEY-----`;
  }
  const match = pem.match(
    /-----BEGIN PUBLIC KEY-----\s*([A-Za-z0-9+/=\s]+)\s*-----END PUBLIC KEY-----/,
  );
  if (!match) return pem;
  const body = match[1].replace(/\s+/g, "");
  const wrapped = body.match(/.{1,64}/g)?.join("\n") ?? body;
  return `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----`;
}

export async function getWixAppCredentials() {
  const secrets = await getPlatformSecrets();
  const appId = secrets.wixAppId?.trim() || process.env.WIX_APP_ID?.trim() || "";
  const appSecret =
    secrets.wixAppSecret?.trim() || process.env.WIX_APP_SECRET?.trim() || "";
  const publicKey = normalizeWixPublicKey(
    secrets.wixPublicKey?.trim() || process.env.WIX_PUBLIC_KEY?.trim() || "",
  );
  if (!appId || !appSecret) {
    throw new Error("Wix App ID / App Secret missing — set Platform → Settings → Wix app");
  }
  return { appId, appSecret, publicKey };
}

/**
 * External install URL (Wix App Market / button).
 * Dev Center: set App URL / install to https://slotwise.hindaralabs.com/api/wix/install
 */
export async function getWixInstallUrl(state?: string) {
  const { appId } = await getWixAppCredentials();
  const post = new URL(wixRedirectUri());
  if (state) post.searchParams.set("state", state);
  // URLSearchParams encodes once — do not double-encode postInstallationUrl.
  const url = new URL(WIX_APP_INSTALLER);
  url.searchParams.set("appId", appId);
  url.searchParams.set("postInstallationUrl", post.toString());
  return url.toString();
}

function b64UrlToBuf(input: string) {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64");
}

type WixInstancePayload = {
  instanceId?: string;
  instance_id?: string;
  uid?: string;
  siteOwnerId?: string;
  aid?: string;
};

/**
 * Verify Wix `instance` / `signedInstance` query param.
 * Format: HMAC-SHA256(appSecret, data).base64url(JSON) — NOT the webhook public key.
 * https://dev.wix.com/docs/build-apps/develop-your-app/auth/app-instances/parse-the-app-instance-query-parameter
 */
export function verifyWixSignedInstance(
  signedInstance: string | null | undefined,
  appSecret: string | null | undefined,
): { instanceId?: string; ok: boolean; payload?: WixInstancePayload } {
  if (!signedInstance?.trim()) return { ok: false };
  const raw = decodeURIComponent(signedInstance.trim());
  const dot = raw.indexOf(".");
  if (dot < 1) return { ok: false };

  try {
    const sigB64 = raw.slice(0, dot);
    const dataB64 = raw.slice(dot + 1);
    if (!dataB64) return { ok: false };

    const payload = JSON.parse(b64UrlToBuf(dataB64).toString("utf8")) as WixInstancePayload;
    const instanceId = payload.instanceId || payload.instance_id;

    if (!appSecret?.trim()) {
      console.warn("[wix] instance accepted without HMAC verify — set Wix app secret");
      return { instanceId, ok: Boolean(instanceId), payload };
    }

    const expected = createHmac("sha256", appSecret).update(dataB64).digest();
    const actual = b64UrlToBuf(sigB64);
    const ok =
      actual.length === expected.length &&
      timingSafeEqual(actual, expected) &&
      Boolean(instanceId);

    return { instanceId, ok, payload };
  } catch (e) {
    console.error("[wix] signedInstance verify failed", e);
    return { ok: false };
  }
}

/** Recommended Wix path: resolve instance via oauth2/token-info. */
export async function resolveWixInstanceToken(token: string): Promise<string | null> {
  const raw = token.trim();
  if (!raw) return null;
  const candidates = [raw];
  const noBearer = raw.replace(/^Bearer\s+/i, "").trim();
  if (noBearer && noBearer !== raw) candidates.push(noBearer);

  for (const candidate of candidates) {
    try {
      const res = await fetch(`${WIX_API}/oauth2/token-info`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: candidate }),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { instanceId?: string };
      if (data.instanceId) return data.instanceId;
    } catch {
      /* try next */
    }
  }
  return null;
}

/** HMAC verify first; fall back to Token Info API. */
export async function resolveWixInstanceId(opts: {
  signedInstance?: string | null;
  instanceId?: string | null;
  appSecret?: string | null;
}): Promise<{ instanceId: string | null; ok: boolean }> {
  const signed = opts.signedInstance?.trim() || null;
  if (signed) {
    const verified = verifyWixSignedInstance(signed, opts.appSecret || null);
    if (verified.ok && verified.instanceId) {
      return { instanceId: verified.instanceId, ok: true };
    }
    const fromToken = await resolveWixInstanceToken(signed);
    if (fromToken) return { instanceId: fromToken, ok: true };
  }
  if (opts.instanceId?.trim()) {
    // Plain instanceId alone is not trusted when a signed blob was also sent and failed.
    if (signed) return { instanceId: null, ok: false };
    return { instanceId: opts.instanceId.trim(), ok: true };
  }
  return { instanceId: null, ok: false };
}

export async function createWixAccessToken(instanceId: string): Promise<WixAccessToken> {
  const { appId, appSecret } = await getWixAppCredentials();
  const res = await fetch(WIX_OAUTH_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: appId,
      client_secret: appSecret,
      instance_id: instanceId,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as WixAccessToken & { message?: string; error?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.message || data.error || `Wix token failed (${res.status})`);
  }
  return data;
}

export async function fetchWixSiteProperties(accessToken: string): Promise<WixSiteProperties | null> {
  try {
    const res = await fetch(`${WIX_API}/site-properties/v4/properties`, {
      headers: { Authorization: accessToken },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      properties?: { siteDisplayName?: string; timeZone?: string };
    };
    return {
      siteDisplayName: data.properties?.siteDisplayName ?? null,
      timeZone: data.properties?.timeZone ?? null,
    };
  } catch {
    return null;
  }
}

/** My Sites — always works; never use instanceId in /dashboard/{id}. */
export const WIX_MY_SITES_URL = "https://manage.wix.com/account/websites";

/**
 * Resolve a working Editor link.
 * Prefer Get Editor URLs (needs Read Site URLs); else classic editor entry with metaSiteId;
 * else My Sites. Never open /dashboard/{instanceId}.
 */
export async function resolveWixEditorLinks(accessToken: string): Promise<{
  editorUrl: string;
  metaSiteId: string | null;
  source: "editor-urls" | "editor" | "my-sites";
}> {
  let metaSiteId: string | null = null;

  try {
    const inst = await fetch(`${WIX_API}/apps/v1/instance`, {
      headers: { Authorization: accessToken },
    });
    if (inst.ok) {
      const data = (await inst.json()) as {
        site?: { siteId?: string; metaSiteId?: string; id?: string };
        instance?: { instanceId?: string };
      };
      const siteId = data.site?.metaSiteId || data.site?.siteId || data.site?.id || null;
      const instanceId = data.instance?.instanceId || null;
      // Never treat app instanceId as metaSiteId (that 403s on /dashboard/{id})
      if (siteId && siteId !== instanceId) metaSiteId = siteId;
    }
  } catch {
    /* ignore */
  }

  try {
    const res = await fetch(`${WIX_API}/editor-urls`, {
      headers: { Authorization: accessToken },
    });
    if (res.ok) {
      const data = (await res.json()) as { urls?: { editorUrl?: string } };
      if (data.urls?.editorUrl?.startsWith("http")) {
        return {
          editorUrl: data.urls.editorUrl,
          metaSiteId,
          source: "editor-urls",
        };
      }
    }
  } catch {
    /* ignore — missing Read Site URLs permission is common */
  }

  if (metaSiteId) {
    // Classic Editor entry (logged-in site owner). Prefer this over /dashboard/.../home.
    return {
      editorUrl: `https://editor.wix.com/html/editor/web/renderer/edit/?metaSiteId=${encodeURIComponent(metaSiteId)}`,
      metaSiteId,
      source: "editor",
    };
  }

  return { editorUrl: WIX_MY_SITES_URL, metaSiteId: null, source: "my-sites" };
}

/**
 * Activate Dev Center "Embedded Script" for this instance (no owner paste).
 * Requires: Embedded Script extension + Manage Embedded Scripts permission +
 * WIX_EMBEDDED_SCRIPT_COMPONENT_ID (extension GUID) in env.
 * Script HTML in Dev Center must use {{publicKey}} dynamic param.
 */
export async function embedWixBookingScript(opts: {
  accessToken: string;
  publicKey: string;
}): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const componentId =
    process.env.WIX_EMBEDDED_SCRIPT_COMPONENT_ID?.trim() ||
    process.env.WIX_EMBED_SCRIPT_ID?.trim() ||
    "";
  if (!componentId) {
    return { ok: false, skipped: true, error: "WIX_EMBEDDED_SCRIPT_COMPONENT_ID not set" };
  }

  try {
    const res = await fetch(`${WIX_API}/apps/v1/scripts`, {
      method: "POST",
      headers: {
        Authorization: opts.accessToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        componentId,
        properties: {
          parameters: { publicKey: opts.publicKey },
        },
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[wix] embedScript failed", res.status, body);
      return { ok: false, error: `embedScript ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    console.error("[wix] embedScript error", e);
    return { ok: false, error: e instanceof Error ? e.message : "embedScript failed" };
  }
}
