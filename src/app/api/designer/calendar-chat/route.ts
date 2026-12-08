import { z } from "zod";
import { getCalendarChatAnalytics } from "@/lib/ai-calendar-chat";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { canUse, entitlementsForTier } from "@/lib/plan-entitlements";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

const patchSchema = z.object({
  webflowSiteId: z.string().optional().nullable(),
  publicKey: z.string().optional().nullable(),
  enabled: z.boolean(),
});

function planMeta(tier: string | null | undefined) {
  const entitlements = entitlementsForTier(tier);
  return {
    allowed: canUse(tier, "ai_calendar_chat"),
    planTier: entitlements.tier,
    planLabel: entitlements.label,
    upgradeUrl: entitlements.upgradeUrl,
    upgradeLabel: entitlements.gates.ai_calendar_chat.upgradeLabel,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;
  const { site } = auth;

  const analytics = await getCalendarChatAnalytics(site.id);
  return designerJson(request, {
    enabled: site.calendarChatEnabled,
    publicKey: site.publicKey,
    analytics,
    ...planMeta(site.plan?.tier),
  });
}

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

  if (!canUse(site.plan?.tier, "ai_calendar_chat")) {
    return designerJson(
      request,
      {
        error: "AI Calendar Chat requires Business or Agency",
        ...planMeta(site.plan?.tier),
      },
      { status: 403 },
    );
  }

  const updated = await prisma.site.update({
    where: { id: site.id },
    data: { calendarChatEnabled: parsed.data.enabled },
    select: { calendarChatEnabled: true, publicKey: true },
  });
  const analytics = await getCalendarChatAnalytics(site.id);

  return designerJson(request, {
    enabled: updated.calendarChatEnabled,
    publicKey: updated.publicKey,
    analytics,
    ...planMeta(site.plan?.tier),
  });
}
