import { z } from "zod";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { listOwnerNotifications } from "@/lib/owner-notifications";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;
  const inbox = await listOwnerNotifications(auth.site.id, 20);
  return designerJson(request, inbox);
}

const patchSchema = z.object({
  webflowSiteId: z.string().optional().nullable(),
  publicKey: z.string().optional().nullable(),
  ids: z.array(z.string()).optional(),
  all: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return designerJson(request, { error: "Invalid payload" }, { status: 400 });
  }
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: parsed.data.webflowSiteId,
    publicKey: parsed.data.publicKey,
  });
  if (!auth.ok) return auth.response;
  const { site } = auth;

  if (parsed.data.all) {
    await prisma.ownerNotification.updateMany({
      where: { siteId: site.id, readAt: null },
      data: { readAt: new Date() },
    });
  } else if (parsed.data.ids?.length) {
    await prisma.ownerNotification.updateMany({
      where: { siteId: site.id, id: { in: parsed.data.ids } },
      data: { readAt: new Date() },
    });
  }
  const inbox = await listOwnerNotifications(site.id, 20);
  return designerJson(request, inbox);
}
