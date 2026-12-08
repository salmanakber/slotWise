import { NextResponse } from "next/server";
import {
  getWixAppCredentials,
  resolveWixInstanceId,
  resolveWixInstanceToken,
  wixConfigured,
} from "@/lib/wix";
import { provisionWixInstall } from "@/lib/wix-provision";
import { prisma } from "@/lib/prisma";
import { PUBLIC_CORS_HEADERS, publicCorsOptions, publicJson } from "@/lib/cors";
import { ensureWixWidgetSlot, newWixWidgetKey } from "@/lib/wix-widget-brand";

export const dynamic = "force-dynamic";

/**
 * Resolve Slotwise publicKey for the Wix Site Widget (settings + auto-link).
 * Body may include widgetKey to register/limit per-widget instances.
 */
export async function OPTIONS() {
  return publicCorsOptions();
}

async function resolveInstanceId(request: Request, body: {
  instance?: string;
  signedInstance?: string;
  instanceId?: string;
}) {
  const authHeader = request.headers.get("authorization")?.trim() || "";
  let instanceId: string | null = null;

  if (authHeader) {
    instanceId = await resolveWixInstanceToken(authHeader);
    if (!instanceId) {
      const stripped = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (stripped && stripped !== authHeader) {
        instanceId = await resolveWixInstanceToken(stripped);
      }
    }
  }

  if (!instanceId) {
    const signed = body.signedInstance || body.instance || null;
    const { appSecret } = await getWixAppCredentials();
    const resolved = await resolveWixInstanceId({
      signedInstance: signed,
      instanceId: body.instanceId || null,
      appSecret,
    });
    if (resolved.instanceId && resolved.ok) instanceId = resolved.instanceId;
  }

  return instanceId;
}

export async function POST(request: Request) {
  if (!(await wixConfigured())) {
    return publicJson({ error: "Wix app not configured" }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    instance?: string;
    signedInstance?: string;
    instanceId?: string;
    tenantId?: string;
    widgetKey?: string;
    label?: string;
  };

  const instanceId = await resolveInstanceId(request, body);
  if (!instanceId) {
    return publicJson({ error: "Invalid or missing Wix instance" }, { status: 401 });
  }

  let site = await prisma.site.findFirst({
    where: { wixToken: { instanceId } },
    select: { id: true, publicKey: true, name: true, status: true, planId: true },
  });

  if (!site) {
    try {
      const provisioned = await provisionWixInstall({
        instanceId,
        tenantId: body.tenantId || null,
      });
      site = await prisma.site.findUnique({
        where: { id: provisioned.site.id },
        select: { id: true, publicKey: true, name: true, status: true, planId: true },
      });
    } catch (e) {
      console.error("[wix/widget-config] provision", e);
      return publicJson({ error: "Could not link Wix site" }, { status: 500 });
    }
  }

  if (!site) {
    return publicJson({ error: "Could not link Wix site" }, { status: 500 });
  }

  const plan = site.planId
    ? await prisma.plan.findUnique({ where: { id: site.planId }, select: { tier: true } })
    : null;

  const widgetKey = (body.widgetKey || "").trim() || newWixWidgetKey();
  const slot = await ensureWixWidgetSlot({
    siteId: site.id,
    widgetKey,
    planTier: plan?.tier,
    label: body.label || null,
  });

  if (!slot.ok) {
    return publicJson(
      {
        error: slot.error,
        code: slot.code,
        limit: slot.limit,
        used: slot.used,
        upgradeUrl: "https://slotwise.hindaralabs.com/dashboard/plans",
      },
      { status: 402 },
    );
  }

  const widget = await prisma.wixWidgetConfig.findUnique({
    where: { siteId_widgetKey: { siteId: site.id, widgetKey: slot.config.widgetKey } },
  });

  await prisma.site
    .update({
      where: { id: site.id },
      data: { wixWidgetPlacedAt: new Date() },
    })
    .catch((e) => console.warn("[wix/widget-config] place flag", e));

  return publicJson({
    ok: true,
    publicKey: site.publicKey,
    name: site.name,
    widgetKey: slot.config.widgetKey,
    created: slot.created,
    useWorkspaceBrand: widget?.useWorkspaceBrand ?? true,
    calendarStyle: widget?.calendarStyle || null,
    bookUrl: `https://slotwise.hindaralabs.com/book/${site.publicKey}?embed=1&widget=${encodeURIComponent(slot.config.widgetKey)}`,
  });
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization")?.trim() || "";
  if (!authHeader) {
    return new NextResponse(JSON.stringify({ error: "Authorization required" }), {
      status: 401,
      headers: { ...PUBLIC_CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
  const fake = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: "{}",
  });
  return POST(fake);
}
