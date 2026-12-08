import { z } from "zod";
import { decryptSecret } from "@/lib/crypto";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { canUse, entitlementsForTier } from "@/lib/plan-entitlements";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const schema = z.object({
  webflowSiteId: z.string().optional().nullable(),
  publicKey: z.string().optional().nullable(),
});

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json().catch(() => ({})));
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: body.webflowSiteId,
      publicKey: body.publicKey,
    });
    if (!auth.ok) return auth.response;
    const { site } = auth;

    const tier = site.plan?.tier ?? "FREE";
    if (!canUse(tier, "publish")) {
      return designerJson(
        request,
        { error: "Publish requires an active plan", upgrade: true, entitlements: entitlementsForTier(tier) },
        { status: 402 },
      );
    }

    if (!site.webflowSiteId) {
      return designerJson(
        request,
        { error: "No Webflow site linked", hint: "Use Designer notify + publish manually" },
        { status: 400 },
      );
    }

    const tokenRow = await prisma.webflowToken.findUnique({ where: { siteId: site.id } });
    if (!tokenRow) {
      return designerJson(
        request,
        { error: "Reconnect Webflow to publish from Slotwise", reconnect: true },
        { status: 401 },
      );
    }

    const access = decryptSecret(tokenRow.accessTokenEncrypted);
    const res = await fetch(`https://api.webflow.com/v2/sites/${site.webflowSiteId}/publish`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access}`,
        "Content-Type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ publishToWebflowSubdomain: true }),
    });

    if (!res.ok) {
      const text = await res.text();
      return designerJson(
        request,
        { error: "Webflow publish failed", detail: text },
        { status: 502 },
      );
    }

    const data = await res.json();
    await prisma.auditLog.create({
      data: { scope: "SITE", action: "webflow.published", siteId: site.id, meta: data },
    });

    return designerJson(request, { ok: true, data });
  } catch (e) {
    return designerJson(
      request,
      { error: e instanceof Error ? e.message : "Publish failed" },
      { status: 400 },
    );
  }
}
