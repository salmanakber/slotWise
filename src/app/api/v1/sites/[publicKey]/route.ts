import { BookingError, loadSiteBundle } from "@/lib/booking/create";
import { publicCorsOptions, publicJson } from "@/lib/cors";
import { canUse } from "@/lib/plan-entitlements";
import { prisma } from "@/lib/prisma";
import { getTheme } from "@/lib/themes";
import { getWixWidgetConfig, mergeWixWidgetBranding } from "@/lib/wix-widget-brand";
import { validateWebflowConnection } from "@/lib/webflow-uninstall";

export async function OPTIONS() {
  return publicCorsOptions();
}

export async function GET(
  request: Request,
  context: { params: Promise<{ publicKey: string }> },
) {
  const { publicKey } = await context.params;
  const widgetKey = new URL(request.url).searchParams.get("widget")?.trim() || null;

  try {
    // If Webflow app was uninstalled, deactivate so leftover mounts stop working
    const row = await prisma.site.findUnique({
      where: { publicKey },
      select: { id: true, webflowSiteId: true, status: true, channel: true },
    });
    if (row?.webflowSiteId && row.status === "ACTIVE") {
      await validateWebflowConnection(row.id, { force: true }).catch(() => undefined);
    }

    const site = await loadSiteBundle(publicKey);
    let brandingRaw = (site.branding || {}) as Record<string, unknown>;

    // Wix per-widget branding merge (no effect on Webflow)
    if (row?.channel === "WIX" && widgetKey && row.id) {
      const widgetCfg = await getWixWidgetConfig(row.id, widgetKey);
      if (widgetCfg) {
        brandingRaw = mergeWixWidgetBranding(brandingRaw, widgetCfg) as Record<string, unknown>;
      }
    }

    const theme = getTheme((brandingRaw.themeKey as string) || "amber-light");
    const inkColor = (brandingRaw.inkColor as string) || theme.ink;
    const updatedAt =
      (brandingRaw.updatedAt as Date | string | undefined) ||
      site.branding?.updatedAt ||
      null;

    return publicJson(
      {
        publicKey: site.publicKey,
        name: site.name,
        timezone: site.timezone,
        currency: site.currency,
        widgetKey: widgetKey || null,
        brandingVersion: updatedAt ? new Date(updatedAt).getTime() : Date.now(),
        calendarChatEnabled: Boolean(
          site.calendarChatEnabled && canUse(site.plan?.tier, "ai_calendar_chat"),
        ),
        branding: {
          ...brandingRaw,
          inkColor,
          theme: { ...theme, ink: inkColor },
        },
        services: site.services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          durationMin: s.durationMin,
          priceCents: s.priceCents,
        })),
        staff: site.staff.map((s) => ({ id: s.id, name: s.name })),
        payment: {
          mode: site.stripeAccount?.paymentMode ?? "FULL",
          depositPercent: site.stripeAccount?.depositPercent ?? 30,
          chargesEnabled: Boolean(
            site.stripeAccount?.stripeAccountId && site.stripeAccount?.chargesEnabled,
          ),
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      },
    );
  } catch (e) {
    if (e instanceof BookingError) {
      return publicJson(
        { error: e.message, code: e.code },
        { status: e.code === "NOT_FOUND" ? 404 : 400 },
      );
    }
    return publicJson({ error: "Database unavailable" }, { status: 503 });
  }
}
