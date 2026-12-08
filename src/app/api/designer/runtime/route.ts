import { z } from "zod";
import { decryptSecret } from "@/lib/crypto";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { prisma } from "@/lib/prisma";
import { ensureWidgetCustomCode } from "@/lib/webflow";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  webflowSiteId: z.string().optional().nullable(),
  publicKey: z.string().optional().nullable(),
});

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

/**
 * Ensure hosted widget.js is registered + applied on the Webflow site (Custom Code API).
 * Called when placing the booking embed from Designer — no manual paste required.
 */
export async function POST(request: Request) {
  try {
    const parsed = bodySchema.parse(await request.json().catch(() => ({})));
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: parsed.webflowSiteId,
      publicKey: parsed.publicKey,
    });
    if (!auth.ok) return auth.response;
    const { site } = auth;

    if (!site.webflowSiteId) {
      return designerJson(request, { error: "No Webflow site linked" }, { status: 400 });
    }

    const tokenRow = await prisma.webflowToken.findUnique({ where: { siteId: site.id } });
    if (!tokenRow?.accessTokenEncrypted) {
      return designerJson(
        request,
        { error: "Webflow token missing — reconnect the app" },
        { status: 401 },
      );
    }

    const accessToken = decryptSecret(tokenRow.accessTokenEncrypted);
    const applied = await ensureWidgetCustomCode(accessToken, site.webflowSiteId);

    await prisma.site.update({
      where: { id: site.id },
      data: { customCodeApplied: true },
    });

    return designerJson(request, {
      ok: true,
      applied,
      note: "Publish the Webflow site so widget.js appears on the live page.",
    });
  } catch (e) {
    return designerJson(
      request,
      { error: e instanceof Error ? e.message : "Runtime apply failed" },
      { status: 400 },
    );
  }
}
