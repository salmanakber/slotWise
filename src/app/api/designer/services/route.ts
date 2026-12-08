import { z } from "zod";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { prisma } from "@/lib/prisma";
import { paidEventRequiresStripe, siteCanCollectPayments } from "@/lib/payments-gate";
import { canUse, entitlementsForTier } from "@/lib/plan-entitlements";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

const serviceSchema = z.object({
  webflowSiteId: z.string().optional(),
  publicKey: z.string().optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(2000).optional().nullable(),
  category: z.string().max(80).optional().nullable(),
  color: z.string().max(32).optional().nullable(),
  locationType: z.enum(["onsite", "online", "phone", "hybrid"]).optional(),
  capacity: z.number().int().min(1).max(500).optional(),
  durationMin: z.number().int().min(5).max(24 * 60),
  priceCents: z.number().int().min(0).max(10_000_000).optional(),
  bufferBeforeMin: z.number().int().min(0).max(240).optional(),
  bufferAfterMin: z.number().int().min(0).max(240).optional(),
  minNoticeMin: z.number().int().min(0).max(60 * 24 * 30).optional(),
  maxPerDay: z.number().int().min(1).max(100).optional().nullable(),
  active: z.boolean().optional(),
  featured: z.boolean().optional(),
});

export async function GET(request: Request) {
  const url = new URL(request.url);
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;
  const { site } = auth;

  const services = await prisma.service.findMany({
    where: { siteId: site.id },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return designerJson(request, {
    services,
    entitlements: entitlementsForTier(site.plan?.tier),
  });
}

export async function POST(request: Request) {
  try {
    const body = serviceSchema.parse(await request.json());
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: body.webflowSiteId,
      publicKey: body.publicKey,
    });
    if (!auth.ok) return auth.response;
    const { site } = auth;

    const tier = site.plan?.tier ?? "FREE";
    const ent = entitlementsForTier(tier);
    const count = await prisma.service.count({ where: { siteId: site.id } });
    if (ent.eventsLimit != null && count >= ent.eventsLimit) {
      return designerJson(
        request,
        {
          error: `Free plan allows ${ent.eventsLimit} events. Upgrade to add more.`,
          upgrade: true,
          entitlements: ent,
        },
        { status: 402 },
      );
    }

    if (body.category && !canUse(tier, "categories")) {
      return designerJson(
        request,
        { error: "Categories require Pro", upgrade: true, entitlements: ent },
        { status: 402 },
      );
    }
    if (body.featured && !canUse(tier, "featured_events")) {
      return designerJson(
        request,
        { error: "Featured events require Business", upgrade: true, entitlements: ent },
        { status: 402 },
      );
    }
    if ((body.capacity ?? 1) > 1 && !canUse(tier, "capacity")) {
      return designerJson(
        request,
        { error: "Group capacity requires Business", upgrade: true, entitlements: ent },
        { status: 402 },
      );
    }
    if (
      body.locationType &&
      body.locationType !== "onsite" &&
      !canUse(tier, "online_location")
    ) {
      return designerJson(
        request,
        { error: "Online / phone locations require Pro", upgrade: true, entitlements: ent },
        { status: 402 },
      );
    }
    if (
      ((body.bufferBeforeMin ?? 0) > 0 || (body.bufferAfterMin ?? 15) !== 15) &&
      !canUse(tier, "buffers")
    ) {
      return designerJson(
        request,
        { error: "Custom buffers require Pro", upgrade: true, entitlements: ent },
        { status: 402 },
      );
    }

    if (paidEventRequiresStripe(body.priceCents ?? 0)) {
      const payments = await siteCanCollectPayments(site.id);
      if (!payments.canChargePaidEvents) {
        return designerJson(
          request,
          {
            error: payments.message,
            code: "STRIPE_REQUIRED",
            setupUrl: payments.setupUrl,
          },
          { status: 402 },
        );
      }
    }

    const service = await prisma.service.create({
      data: {
        siteId: site.id,
        name: body.name,
        description: body.description ?? null,
        category: canUse(tier, "categories") ? body.category ?? null : null,
        color: body.color ?? "#f5a000",
        locationType: body.locationType ?? "onsite",
        capacity: canUse(tier, "capacity") ? body.capacity ?? 1 : 1,
        durationMin: body.durationMin,
        priceCents: body.priceCents ?? 0,
        bufferBeforeMin: canUse(tier, "buffers") ? body.bufferBeforeMin ?? 0 : 0,
        bufferAfterMin: canUse(tier, "buffers") ? body.bufferAfterMin ?? 15 : 15,
        minNoticeMin: body.minNoticeMin ?? 240,
        maxPerDay: body.maxPerDay ?? null,
        active: body.active ?? true,
        featured: canUse(tier, "featured_events") ? body.featured ?? false : false,
        sortOrder: count,
      },
    });

    return designerJson(request, { service });
  } catch (e) {
    return designerJson(
      request,
      { error: e instanceof Error ? e.message : "Invalid payload" },
      { status: 400 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const json = await request.json();
    const id = z.string().min(1).parse(json.id);
    const body = serviceSchema.partial().parse(json);
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: body.webflowSiteId,
      publicKey: body.publicKey,
    });
    if (!auth.ok) return auth.response;
    const { site } = auth;

    const existing = await prisma.service.findFirst({
      where: { id, siteId: site.id },
      include: { site: { include: { plan: true } } },
    });
    if (!existing) return designerJson(request, { error: "Not found" }, { status: 404 });

    const tier = existing.site.plan?.tier ?? "FREE";
    const nextPrice = body.priceCents !== undefined ? body.priceCents : existing.priceCents;
    if (paidEventRequiresStripe(nextPrice)) {
      const payments = await siteCanCollectPayments(existing.siteId);
      if (!payments.canChargePaidEvents) {
        return designerJson(
          request,
          {
            error: payments.message,
            code: "STRIPE_REQUIRED",
            setupUrl: payments.setupUrl,
          },
          { status: 402 },
        );
      }
    }
    const service = await prisma.service.update({
      where: { id },
      data: {
        name: body.name,
        description: body.description === undefined ? undefined : body.description,
        category:
          body.category === undefined
            ? undefined
            : canUse(tier, "categories")
              ? body.category
              : existing.category,
        color: body.color,
        locationType: body.locationType,
        capacity:
          body.capacity !== undefined && canUse(tier, "capacity") ? body.capacity : undefined,
        durationMin: body.durationMin,
        priceCents: body.priceCents,
        bufferBeforeMin:
          body.bufferBeforeMin !== undefined && canUse(tier, "buffers")
            ? body.bufferBeforeMin
            : undefined,
        bufferAfterMin:
          body.bufferAfterMin !== undefined && canUse(tier, "buffers")
            ? body.bufferAfterMin
            : undefined,
        minNoticeMin: body.minNoticeMin,
        maxPerDay: body.maxPerDay,
        active: body.active,
        featured:
          body.featured !== undefined && canUse(tier, "featured_events")
            ? body.featured
            : undefined,
      },
    });
    return designerJson(request, { service });
  } catch (e) {
    return designerJson(
      request,
      { error: e instanceof Error ? e.message : "Invalid payload" },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;
  if (!id) return designerJson(request, { error: "id required" }, { status: 400 });
  await prisma.service.deleteMany({ where: { id, siteId: auth.site.id } });
  return designerJson(request, { ok: true });
}
