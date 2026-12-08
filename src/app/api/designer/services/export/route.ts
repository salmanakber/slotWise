import { NextResponse } from "next/server";
import {
  designerCorsHeaders,
  designerJson,
  designerOptions,
  requireDesignerAuth,
} from "@/lib/designer-auth";
import { canUse, entitlementsForTier } from "@/lib/plan-entitlements";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const format = url.searchParams.get("format") || "json";
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;
  const { site } = auth;

  const tier = site.plan?.tier ?? "FREE";
  if (!canUse(tier, "import_export")) {
    return designerJson(
      request,
      {
        error: "Import / export requires Pro",
        upgrade: true,
        entitlements: entitlementsForTier(tier),
      },
      { status: 402 },
    );
  }

  const services = await prisma.service.findMany({
    where: { siteId: site.id },
    orderBy: { sortOrder: "asc" },
  });

  if (format === "csv") {
    const header =
      "name,description,category,durationMin,priceCents,locationType,capacity,bufferBeforeMin,bufferAfterMin,active,featured";
    const rows = services.map((s) =>
      [
        csv(s.name),
        csv(s.description ?? ""),
        csv(s.category ?? ""),
        s.durationMin,
        s.priceCents,
        s.locationType,
        s.capacity,
        s.bufferBeforeMin,
        s.bufferAfterMin,
        s.active,
        s.featured,
      ].join(","),
    );
    const cors = designerCorsHeaders(request);
    if (!cors) {
      return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
    }
    return new NextResponse([header, ...rows].join("\n"), {
      headers: {
        ...cors,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="slotwise-events.csv"`,
      },
    });
  }

  return designerJson(request, {
    exportedAt: new Date().toISOString(),
    site: site.publicKey,
    services,
  });
}

function csv(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
