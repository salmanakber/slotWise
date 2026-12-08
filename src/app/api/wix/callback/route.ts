import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { encode } from "next-auth/jwt";
import { Role } from "@prisma/client";
import {
  appOrigin,
  getWixAppCredentials,
  resolveWixInstanceId,
  wixConfigured,
} from "@/lib/wix";
import { provisionWixInstall } from "@/lib/wix-provision";
import { prisma } from "@/lib/prisma";

function installRedirect(status: string, extra?: Record<string, string>) {
  const url = new URL(`${appOrigin()}/install/wix`);
  url.searchParams.set("status", status);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v) url.searchParams.set(k, v);
    }
  }
  return NextResponse.redirect(url.toString());
}

async function maybeSetSession(userId: string | null) {
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return null;
  return encode({
    token: {
      id: user.id,
      sub: user.id,
      email: user.email,
      name: user.name ?? user.email,
      role: user.role ?? Role.WORKSPACE_OWNER,
    },
    secret,
    maxAge: 60 * 60 * 24 * 7,
  });
}

/**
 * Wix post-install redirect.
 * Query: appId, tenantId, instanceId, signedInstance (+ optional state).
 * Success → dashboard inside /wix/app with welcome.
 */
export async function GET(request: Request) {
  if (!(await wixConfigured())) {
    return installRedirect("missing");
  }

  const url = new URL(request.url);
  const instanceIdParam = url.searchParams.get("instanceId");
  const tenantId = url.searchParams.get("tenantId");
  const signedInstance = url.searchParams.get("signedInstance");
  const state = url.searchParams.get("state");
  const jar = await cookies();
  const expected = jar.get("wix_oauth_state")?.value;

  if (expected && state && state !== expected) {
    return installRedirect("denied", { reason: "state_mismatch" });
  }

  try {
    const { appSecret } = await getWixAppCredentials();
    const resolved = await resolveWixInstanceId({
      signedInstance,
      instanceId: instanceIdParam,
      appSecret,
    });
    const instanceId = resolved.instanceId;

    if (!instanceId) {
      return installRedirect("denied", { reason: "missing_instance" });
    }
    if (signedInstance && !resolved.ok) {
      return installRedirect("denied", { reason: "invalid_signature" });
    }

    const provisioned = await provisionWixInstall({
      instanceId,
      tenantId,
    });

    const sessionToken = await maybeSetSession(provisioned.userId);
    // Land straight in the app dashboard with welcome UI.
    const dest = new URL(`${appOrigin()}/wix/app`);
    dest.searchParams.set("welcome", "1");
    dest.searchParams.set("site", provisioned.site.publicKey);
    if (instanceId) dest.searchParams.set("instanceId", instanceId);

    const res = NextResponse.redirect(dest.toString());
    res.cookies.set("wix_oauth_state", "", { path: "/", maxAge: 0 });

    if (sessionToken) {
      const secure = appOrigin().startsWith("https://");
      const cookieName = secure
        ? "__Secure-next-auth.session-token"
        : "next-auth.session-token";
      // Lax for top-level install redirect; session route sets None for iframe.
      res.cookies.set(cookieName, sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    return res;
  } catch (e) {
    console.error("[wix/callback]", e);
    const msg = e instanceof Error ? e.message : "Wix install failed";
    const short = msg.includes("App ID") || msg.includes("Secret")
      ? "missing_credentials"
      : "token_exchange";
    return installRedirect("error", { reason: short, detail: msg.slice(0, 240) });
  }
}
