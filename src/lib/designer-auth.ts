import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { decryptSecret } from "@/lib/crypto";
import { findSiteForDesigner } from "@/lib/designer/site";
import { prisma } from "@/lib/prisma";

const ISSUER = "slotwise-designer";
const AUDIENCE = "designer-extension";
const SESSION_TTL_SEC = 20 * 60; // ID tokens last ~15m; refresh before expiry

export type DesignerSessionClaims = {
  sid: string;
  wsid: string;
  pk: string;
  wuid?: string;
};

export type ResolvedWebflowUser = {
  id?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  siteId?: string;
};

function sessionSecret() {
  const raw =
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    "dev-only-change-me-slotwise-local";
  return new TextEncoder().encode(raw);
}

export function isAllowedDesignerOrigin(origin: string | null): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    // Designer Extension iframe: https://<extension-id>.webflow-ext.com
    if (host === "webflow-ext.com" || host.endsWith(".webflow-ext.com")) return true;
    if (host === "webflow.com" || host.endsWith(".webflow.com")) return true;
    // Local Designer Extension / Vite preview while developing the panel
    if (host === "localhost" || host === "127.0.0.1") return true;
    const app = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL;
    if (app) {
      try {
        if (new URL(app).hostname.toLowerCase() === host) return true;
      } catch {
        /* ignore */
      }
    }
    return false;
  } catch {
    return false;
  }
}

/** CORS headers for Designer Extension calls. Returns null when Origin is hostile. */
export function designerCorsHeaders(request: Request): Record<string, string> | null {
  const origin = request.headers.get("origin");
  const base: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (!origin) return base;
  if (!isAllowedDesignerOrigin(origin)) return null;
  return { ...base, "Access-Control-Allow-Origin": origin };
}

export function designerOptions(request: Request) {
  const headers = designerCorsHeaders(request);
  if (!headers) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }
  return new NextResponse(null, { status: 204, headers });
}

export function designerJson(
  request: Request,
  data: unknown,
  init?: { status?: number },
) {
  const headers = designerCorsHeaders(request);
  if (!headers) {
    return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  }
  return NextResponse.json(data, { status: init?.status ?? 200, headers });
}

export async function mintDesignerSession(claims: DesignerSessionClaims) {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({
    sid: claims.sid,
    wsid: claims.wsid,
    pk: claims.pk,
    wuid: claims.wuid,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_TTL_SEC)
    .sign(sessionSecret());

  return {
    token,
    expiresAt: new Date((now + SESSION_TTL_SEC) * 1000).toISOString(),
    expiresIn: SESSION_TTL_SEC,
  };
}

export async function verifyDesignerSessionToken(
  token: string,
): Promise<DesignerSessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const sid = typeof payload.sid === "string" ? payload.sid : null;
    const wsid = typeof payload.wsid === "string" ? payload.wsid : null;
    const pk = typeof payload.pk === "string" ? payload.pk : null;
    if (!sid || !wsid || !pk) return null;
    return {
      sid,
      wsid,
      pk,
      wuid: typeof payload.wuid === "string" ? payload.wuid : undefined,
    };
  } catch {
    return null;
  }
}

export function bearerFromRequest(request: Request): string | null {
  const h = request.headers.get("authorization") || request.headers.get("Authorization");
  if (!h) return null;
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m?.[1]?.trim() || null;
}

/**
 * Resolve a Designer `webflow.getIdToken()` JWT via Webflow Data API.
 * Requires the site's stored OAuth access token (`authorized_user:read`).
 */
export async function resolveWebflowIdToken(
  accessToken: string,
  idToken: string,
): Promise<ResolvedWebflowUser | null> {
  const res = await fetch("https://api.webflow.com/beta/token/resolve", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({ idToken }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.warn("[designer-auth] token/resolve failed", res.status, detail.slice(0, 200));
    return null;
  }
  const data = (await res.json().catch(() => null)) as ResolvedWebflowUser | null;
  return data;
}

async function siteAccessToken(siteId: string): Promise<string | null> {
  const row = await prisma.webflowToken.findUnique({ where: { siteId } });
  if (!row?.accessTokenEncrypted) return null;
  try {
    return decryptSecret(row.accessTokenEncrypted);
  } catch {
    return null;
  }
}

/**
 * Exchange a Webflow Designer ID token for a Slotwise designer session.
 * Never trusts client siteId alone — Webflow must resolve the ID token and siteId must match.
 */
export async function exchangeDesignerIdToken(input: {
  idToken: string;
  webflowSiteId: string;
}) {
  const site = await prisma.site.findUnique({
    where: { webflowSiteId: input.webflowSiteId },
    include: { branding: true },
  });
  if (!site) {
    return { error: "Site not connected", status: 404 as const };
  }

  const access = await siteAccessToken(site.id);
  if (!access) {
    return {
      error: "Webflow authorization missing — reinstall the Slotwise app",
      status: 401 as const,
      reconnect: true,
    };
  }

  const resolved = await resolveWebflowIdToken(access, input.idToken);
  if (!resolved) {
    return { error: "Invalid or expired Webflow ID token", status: 401 as const };
  }

  if (resolved.siteId && resolved.siteId !== site.webflowSiteId) {
    return {
      error: "ID token site does not match this Webflow site",
      status: 403 as const,
    };
  }

  const session = await mintDesignerSession({
    sid: site.id,
    wsid: site.webflowSiteId!,
    pk: site.publicKey,
    wuid: resolved.id,
  });

  return {
    status: 200 as const,
    ...session,
    site: {
      id: site.id,
      publicKey: site.publicKey,
      name: site.branding?.businessName || site.name,
      webflowSiteId: site.webflowSiteId,
    },
    user: {
      id: resolved.id ?? null,
      email: resolved.email ?? null,
    },
  };
}

type SiteWithPlan = NonNullable<Awaited<ReturnType<typeof findSiteForDesigner>>>;

/**
 * Require a verified designer session (Bearer JWT). Client-supplied site IDs
 * are only accepted when they match the signed session — never as sole auth.
 */
export async function requireDesignerAuth(
  request: Request,
  hints?: { webflowSiteId?: string | null; publicKey?: string | null },
): Promise<
  | { ok: true; site: SiteWithPlan; session: DesignerSessionClaims }
  | { ok: false; response: NextResponse }
> {
  const cors = designerCorsHeaders(request);
  if (request.headers.get("origin") && !cors?.["Access-Control-Allow-Origin"]) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Origin not allowed" }, { status: 403 }),
    };
  }

  const bearer = bearerFromRequest(request);
  if (!bearer) {
    return {
      ok: false,
      response: designerJson(
        request,
        {
          error: "Unauthorized — missing designer session",
          code: "DESIGNER_AUTH_REQUIRED",
        },
        { status: 401 },
      ),
    };
  }

  const session = await verifyDesignerSessionToken(bearer);
  if (!session) {
    return {
      ok: false,
      response: designerJson(
        request,
        {
          error: "Unauthorized — invalid or expired designer session",
          code: "DESIGNER_AUTH_INVALID",
        },
        { status: 401 },
      ),
    };
  }

  if (hints?.webflowSiteId && hints.webflowSiteId !== session.wsid) {
    return {
      ok: false,
      response: designerJson(
        request,
        { error: "webflowSiteId does not match session" },
        { status: 403 },
      ),
    };
  }
  if (hints?.publicKey && hints.publicKey !== session.pk) {
    return {
      ok: false,
      response: designerJson(
        request,
        { error: "publicKey does not match session" },
        { status: 403 },
      ),
    };
  }

  const site = await findSiteForDesigner({
    webflowSiteId: session.wsid,
    publicKey: session.pk,
  });
  if (!site || site.id !== session.sid) {
    return {
      ok: false,
      response: designerJson(request, { error: "Site not connected" }, { status: 404 }),
    };
  }

  return { ok: true, site, session };
}
