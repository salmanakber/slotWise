import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { requireDemoSite } from "@/lib/site-admin";
import { prisma } from "@/lib/prisma";
import { entitlementsForTier } from "@/lib/plan-entitlements";
import { ensureWixWidgetSlot, newWixWidgetKey } from "@/lib/wix-widget-brand";

export const dynamic = "force-dynamic";

/** Wix-only: list / create / update per-widget branding configs. */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const site = await requireDemoSite();
    if ((site as { channel?: string }).channel !== "WIX") {
      return NextResponse.json({ isWix: false, widgets: [], limit: null, used: 0 });
    }

    const planTier = (site as { plan?: { tier?: string } | null }).plan?.tier || "FREE";
    const ent = entitlementsForTier(planTier);
    const widgets = await prisma.wixWidgetConfig.findMany({
      where: { siteId: site.id },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({
      isWix: true,
      publicKey: site.publicKey,
      widgets,
      used: widgets.length,
      limit: ent.wixWidgetsLimit,
      planTier,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unavailable" },
      { status: 503 },
    );
  }
}

const patchSchema = z.object({
  widgetKey: z.string().min(2),
  label: z.string().nullable().optional(),
  useWorkspaceBrand: z.boolean().optional(),
  themeKey: z.string().nullable().optional(),
  accent: z.string().nullable().optional(),
  inkColor: z.string().nullable().optional(),
  radius: z.number().int().nullable().optional(),
  font: z.string().nullable().optional(),
  layout: z.string().nullable().optional(),
  calendarStyle: z.string().nullable().optional(),
  stripWidthPx: z.number().int().nullable().optional(),
  popupButtonText: z.string().nullable().optional(),
  businessName: z.string().nullable().optional(),
  showStaff: z.boolean().nullable().optional(),
  showPrice: z.boolean().nullable().optional(),
  showDuration: z.boolean().nullable().optional(),
  showBadge: z.boolean().nullable().optional(),
  showLoader: z.boolean().nullable().optional(),
  loaderStyle: z.string().nullable().optional(),
});

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  try {
    const site = await requireDemoSite();
    if ((site as { channel?: string }).channel !== "WIX") {
      return NextResponse.json({ error: "Wix only" }, { status: 400 });
    }

    const { widgetKey, ...rest } = parsed.data;
    const updated = await prisma.wixWidgetConfig.upsert({
      where: { siteId_widgetKey: { siteId: site.id, widgetKey } },
      create: {
        siteId: site.id,
        widgetKey,
        label: rest.label || "Booking widget",
        useWorkspaceBrand: rest.useWorkspaceBrand ?? false,
        themeKey: rest.themeKey ?? undefined,
        accent: rest.accent ?? undefined,
        inkColor: rest.inkColor ?? undefined,
        radius: rest.radius ?? undefined,
        font: rest.font ?? undefined,
        layout: rest.layout ?? undefined,
        calendarStyle: rest.calendarStyle ?? undefined,
        stripWidthPx: rest.stripWidthPx ?? undefined,
        popupButtonText: rest.popupButtonText ?? undefined,
        businessName: rest.businessName ?? undefined,
        showStaff: rest.showStaff ?? undefined,
        showPrice: rest.showPrice ?? undefined,
        showDuration: rest.showDuration ?? undefined,
        showBadge: rest.showBadge ?? undefined,
        showLoader: rest.showLoader ?? undefined,
        loaderStyle: rest.loaderStyle ?? undefined,
      },
      update: {
        ...(rest.label !== undefined ? { label: rest.label } : {}),
        ...(rest.useWorkspaceBrand !== undefined
          ? { useWorkspaceBrand: rest.useWorkspaceBrand }
          : {}),
        ...(rest.themeKey !== undefined ? { themeKey: rest.themeKey } : {}),
        ...(rest.accent !== undefined ? { accent: rest.accent } : {}),
        ...(rest.inkColor !== undefined ? { inkColor: rest.inkColor } : {}),
        ...(rest.radius !== undefined ? { radius: rest.radius } : {}),
        ...(rest.font !== undefined ? { font: rest.font } : {}),
        ...(rest.layout !== undefined ? { layout: rest.layout } : {}),
        ...(rest.calendarStyle !== undefined ? { calendarStyle: rest.calendarStyle } : {}),
        ...(rest.stripWidthPx !== undefined ? { stripWidthPx: rest.stripWidthPx } : {}),
        ...(rest.popupButtonText !== undefined ? { popupButtonText: rest.popupButtonText } : {}),
        ...(rest.businessName !== undefined ? { businessName: rest.businessName } : {}),
        ...(rest.showStaff !== undefined ? { showStaff: rest.showStaff } : {}),
        ...(rest.showPrice !== undefined ? { showPrice: rest.showPrice } : {}),
        ...(rest.showDuration !== undefined ? { showDuration: rest.showDuration } : {}),
        ...(rest.showBadge !== undefined ? { showBadge: rest.showBadge } : {}),
        ...(rest.showLoader !== undefined ? { showLoader: rest.showLoader } : {}),
        ...(rest.loaderStyle !== undefined ? { loaderStyle: rest.loaderStyle } : {}),
      },
    });

    return NextResponse.json({ ok: true, widget: updated });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Save failed" },
      { status: 500 },
    );
  }
}

const postSchema = z.object({
  label: z.string().optional(),
});

/** Create a new widget slot (respects plan limit). */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const json = await request.json().catch(() => ({}));
  const parsed = postSchema.safeParse(json);

  try {
    const site = await requireDemoSite();
    if ((site as { channel?: string }).channel !== "WIX") {
      return NextResponse.json({ error: "Wix only" }, { status: 400 });
    }
    const planTier = (site as { plan?: { tier?: string } | null }).plan?.tier || "FREE";
    const result = await ensureWixWidgetSlot({
      siteId: site.id,
      widgetKey: newWixWidgetKey(),
      planTier,
      label: parsed.success ? parsed.data.label : undefined,
    });
    if (!result.ok) {
      return NextResponse.json(result, { status: 402 });
    }
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Create failed" },
      { status: 500 },
    );
  }
}
