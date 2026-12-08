import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions, isPlatformRole } from "@/lib/auth";
import {
  designerJson,
  designerOptions,
  requireDesignerAuth,
} from "@/lib/designer-auth";
import { prisma } from "@/lib/prisma";
import { requireDemoSite } from "@/lib/site-admin";
import { uninstallSlotwiseFromWebflowSite } from "@/lib/webflow-uninstall";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  webflowSiteId: z.string().optional().nullable(),
  publicKey: z.string().optional().nullable(),
  siteId: z.string().optional().nullable(),
});

/**
 * Marketplace-compliant uninstall (Webflow guidelines):
 * - DELETE App-applied Custom Code at site + page level
 * - Deactivate Slotwise so booking embeds stop serving
 * - Revoke + delete OAuth token
 * Designer calls require a verified designer session Bearer token.
 * Dashboard calls require a signed-in workspace owner / platform role.
 */
export async function POST(request: Request) {
  const json = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json ?? {});
  if (!parsed.success) {
    return designerJson(request, { error: "Invalid uninstall request" }, { status: 400 });
  }

  const bearer = request.headers.get("authorization") || request.headers.get("Authorization");
  if (bearer?.toLowerCase().startsWith("bearer ")) {
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: parsed.data.webflowSiteId,
      publicKey: parsed.data.publicKey,
    });
    if (!auth.ok) return auth.response;

    const result = await uninstallSlotwiseFromWebflowSite({
      siteId: auth.site.id,
      reason: "manual_uninstall",
    });
    return designerJson(request, {
      ...result,
      message:
        "Slotwise cleaned up: App scripts removed from the site, bookings turned off, and Webflow access revoked. Publish your site so script removal goes live. If any booking iframe remains on a page, delete it in Designer (other pages too), then Publish.",
    });
  }

  const session = await getServerSession(authOptions);
  let site =
    (parsed.data.siteId
      ? await prisma.site.findUnique({ where: { id: parsed.data.siteId } })
      : null) ||
    (parsed.data.webflowSiteId
      ? await prisma.site.findUnique({ where: { webflowSiteId: parsed.data.webflowSiteId } })
      : null) ||
    (parsed.data.publicKey
      ? await prisma.site.findUnique({ where: { publicKey: parsed.data.publicKey } })
      : null);

  if (!site && session?.user) {
    try {
      site = await requireDemoSite();
    } catch {
      site = null;
    }
  }

  if (!site) {
    return designerJson(request, { error: "Site not found" }, { status: 404 });
  }

  const isOwner =
    Boolean(session?.user) &&
    (isPlatformRole(session?.user?.role) ||
      Boolean(
        await prisma.membership.findFirst({
          where: {
            userId: session!.user!.id,
            workspaceId: site.workspaceId,
          },
        }),
      ));

  if (!isOwner) {
    return designerJson(request, { error: "Unauthorized" }, { status: 401 });
  }

  const result = await uninstallSlotwiseFromWebflowSite({
    siteId: site.id,
    reason: "manual_uninstall",
  });

  return designerJson(request, {
    ...result,
    message:
      "Slotwise cleaned up: App scripts removed from the site, bookings turned off, and Webflow access revoked. Publish your site so script removal goes live. If any booking iframe remains on a page, delete it in Designer (other pages too), then Publish.",
  });
}

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}
