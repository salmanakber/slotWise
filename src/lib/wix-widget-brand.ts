import { prisma } from "@/lib/prisma";
import { entitlementsForTier } from "@/lib/plan-entitlements";

export type BrandingLike = {
  themeKey?: string | null;
  accent?: string | null;
  inkColor?: string | null;
  radius?: number | null;
  font?: string | null;
  layout?: string | null;
  calendarStyle?: string | null;
  stripWidthPx?: number | null;
  popupButtonText?: string | null;
  businessName?: string | null;
  showStaff?: boolean | null;
  showPrice?: boolean | null;
  showDuration?: boolean | null;
  showBadge?: boolean | null;
  showLoader?: boolean | null;
  loaderStyle?: string | null;
  updatedAt?: Date | string | null;
  [key: string]: unknown;
};

/** Merge workspace Branding with optional Wix per-widget overrides. */
export function mergeWixWidgetBranding(
  workspace: BrandingLike | null | undefined,
  widget: BrandingLike & { useWorkspaceBrand?: boolean } | null | undefined,
): BrandingLike {
  const base = { ...(workspace || {}) };
  if (!widget || widget.useWorkspaceBrand !== false) {
    // Still allow calendar/layout overrides while using workspace theme colors
    const out = { ...base };
    if (widget?.calendarStyle) out.calendarStyle = widget.calendarStyle;
    if (widget?.layout) out.layout = widget.layout;
    if (typeof widget?.stripWidthPx === "number") out.stripWidthPx = widget.stripWidthPx;
    if (widget?.popupButtonText) out.popupButtonText = widget.popupButtonText;
    if (widget?.updatedAt) out.updatedAt = widget.updatedAt;
    return out;
  }
  return {
    ...base,
    themeKey: widget.themeKey ?? base.themeKey,
    accent: widget.accent ?? base.accent,
    inkColor: widget.inkColor ?? base.inkColor,
    radius: widget.radius ?? base.radius,
    font: widget.font ?? base.font,
    layout: widget.layout ?? base.layout,
    calendarStyle: widget.calendarStyle ?? base.calendarStyle,
    stripWidthPx: widget.stripWidthPx ?? base.stripWidthPx,
    popupButtonText: widget.popupButtonText ?? base.popupButtonText,
    businessName: widget.businessName ?? base.businessName,
    showStaff: widget.showStaff ?? base.showStaff,
    showPrice: widget.showPrice ?? base.showPrice,
    showDuration: widget.showDuration ?? base.showDuration,
    showBadge: widget.showBadge ?? base.showBadge,
    showLoader: widget.showLoader ?? base.showLoader,
    loaderStyle: widget.loaderStyle ?? base.loaderStyle,
    updatedAt: widget.updatedAt ?? base.updatedAt,
  };
}

export async function getWixWidgetConfig(siteId: string, widgetKey: string | null | undefined) {
  if (!widgetKey?.trim()) return null;
  return prisma.wixWidgetConfig.findUnique({
    where: { siteId_widgetKey: { siteId, widgetKey: widgetKey.trim() } },
  });
}

export async function ensureWixWidgetSlot(opts: {
  siteId: string;
  widgetKey: string;
  planTier?: string | null;
  label?: string | null;
}): Promise<
  | { ok: true; created: boolean; config: { id: string; widgetKey: string } }
  | { ok: false; error: string; code: "LIMIT"; limit: number; used: number }
> {
  const key = opts.widgetKey.trim();
  const existing = await prisma.wixWidgetConfig.findUnique({
    where: { siteId_widgetKey: { siteId: opts.siteId, widgetKey: key } },
  });
  if (existing) {
    return {
      ok: true,
      created: false,
      config: { id: existing.id, widgetKey: existing.widgetKey },
    };
  }

  const limit = entitlementsForTier(opts.planTier).wixWidgetsLimit;
  const used = await prisma.wixWidgetConfig.count({ where: { siteId: opts.siteId } });
  if (limit !== null && used >= limit) {
    return { ok: false, error: "Wix widget limit reached for your plan", code: "LIMIT", limit, used };
  }

  const created = await prisma.wixWidgetConfig.create({
    data: {
      siteId: opts.siteId,
      widgetKey: key,
      label: opts.label?.trim() || `Widget ${used + 1}`,
      useWorkspaceBrand: true,
    },
  });
  return {
    ok: true,
    created: true,
    config: { id: created.id, widgetKey: created.widgetKey },
  };
}

export function newWixWidgetKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `ww_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `ww_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
