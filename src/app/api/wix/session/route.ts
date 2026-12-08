import { NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { Role } from "@prisma/client";
import {
  appOrigin,
  getWixAppCredentials,
  resolveWixInstanceId,
  resolveWixInstanceToken,
  wixConfigured,
} from "@/lib/wix";
import { provisionWixInstall } from "@/lib/wix-provision";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

async function setSessionCookie(
  res: NextResponse,
  user: { id: string; email: string; name: string | null; role: Role },
) {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) return false;

  const sessionToken = await encode({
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

  const secure = appOrigin().startsWith("https://");
  const cookieName = secure
    ? "__Secure-next-auth.session-token"
    : "next-auth.session-token";

  res.cookies.set(cookieName, sessionToken, {
    httpOnly: true,
    sameSite: "none",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return true;
}

/**
 * Establish a Slotwise session for the Wix Dashboard iframe.
 * Wix passes instance / signedInstance on the dashboard page URL.
 * Cookies use SameSite=None so they work inside manage.wix.com.
 */
export async function POST(request: Request) {
  if (!(await wixConfigured())) {
    return NextResponse.json({ error: "Wix app not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    instanceId?: string;
    signedInstance?: string;
    instance?: string;
    tenantId?: string;
  };

  // Editor settings panel: fetchWithAuth → Authorization → token-info
  const authHeader = request.headers.get("authorization")?.trim() || "";
  let instanceId: string | null = null;
  if (authHeader) {
    instanceId =
      (await resolveWixInstanceToken(authHeader)) ||
      (await resolveWixInstanceToken(authHeader.replace(/^Bearer\s+/i, "").trim()));
  }

  const signedInstance = body.signedInstance || body.instance || null;
  if (!instanceId) {
    const { appSecret } = await getWixAppCredentials();
    const resolved = await resolveWixInstanceId({
      signedInstance,
      instanceId: body.instanceId || null,
      appSecret,
    });
    if (signedInstance && !resolved.ok) {
      return NextResponse.json({ error: "Invalid Wix signature" }, { status: 401 });
    }
    instanceId = resolved.instanceId;
  }

  if (!instanceId) {
    return NextResponse.json({ error: "Missing Wix instance" }, { status: 400 });
  }

  let site = await prisma.site.findFirst({
    where: { wixToken: { instanceId } },
    include: {
      wixToken: true,
      workspace: {
        include: {
          memberships: { orderBy: { createdAt: "asc" }, take: 1 },
        },
      },
    },
  });

  // Valid Wix instance but not linked yet → provision on the spot (first open after install).
  if (!site) {
    try {
      const provisioned = await provisionWixInstall({
        instanceId,
        tenantId: body.tenantId || null,
      });
      site = await prisma.site.findUnique({
        where: { id: provisioned.site.id },
        include: {
          wixToken: true,
          workspace: {
            include: {
              memberships: { orderBy: { createdAt: "asc" }, take: 1 },
            },
          },
        },
      });
    } catch (e) {
      console.error("[wix/session] provision failed", e);
      return NextResponse.json(
        { error: "Could not link this Wix site. Try Install / reconnect." },
        { status: 500 },
      );
    }
  }

  if (!site) {
    return NextResponse.json(
      { error: "Site not linked — install Slotwise from the App Market first" },
      { status: 404 },
    );
  }

  let userId: string | null | undefined =
    site.workspace.memberships[0]?.userId ||
    (
      await prisma.membership.findFirst({
        where: { workspaceId: site.workspaceId },
        orderBy: { createdAt: "asc" },
      })
    )?.userId;

  if (!userId) {
    // Repair older installs that created a site without an owner.
    const repaired = await provisionWixInstall({
      instanceId,
      tenantId: body.tenantId || site.wixSiteId,
    });
    userId = repaired.userId;
  }

  if (!userId) {
    return NextResponse.json({ error: "No owner for this Wix site" }, { status: 404 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "Owner not found" }, { status: 404 });
  }

  if (!(process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET)) {
    return NextResponse.json({ error: "Auth not configured" }, { status: 503 });
  }

  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Auth not configured" }, { status: 503 });
  }

  // Short-lived token so Editor Settings can open workspace in a first-party tab
  // (cross-origin iframes cannot reliably set auth cookies).
  const openToken = await encode({
    token: {
      purpose: "wix-open",
      id: user.id,
      sub: user.id,
      email: user.email,
      name: user.name ?? user.email,
      role: user.role ?? Role.WORKSPACE_OWNER,
    },
    secret,
    maxAge: 60 * 5,
  });

  const res = NextResponse.json({
    ok: true,
    site: { publicKey: site.publicKey, name: site.name },
    dashboardPath: "/dashboard?welcome=1",
    openToken,
  });

  const ok = await setSessionCookie(res, user);
  if (!ok) {
    return NextResponse.json({ error: "Auth not configured" }, { status: 503 });
  }

  return res;
}
