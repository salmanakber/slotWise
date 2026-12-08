import {
  resolveWixInstanceToken,
  wixConfigured,
} from "@/lib/wix";
import { prisma } from "@/lib/prisma";
import { publicCorsOptions, publicJson } from "@/lib/cors";
import { z } from "zod";

export const dynamic = "force-dynamic";

/** Editor settings panel (fetchWithAuth) — save per-widget branding without dashboard session. */
export async function OPTIONS() {
  return publicCorsOptions();
}

const bodySchema = z.object({
  widgetKey: z.string().min(2),
  useWorkspaceBrand: z.boolean().optional(),
  themeKey: z.string().nullable().optional(),
  accent: z.string().nullable().optional(),
  calendarStyle: z.string().nullable().optional(),
  layout: z.string().nullable().optional(),
  stripWidthPx: z.number().int().nullable().optional(),
  label: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  if (!(await wixConfigured())) {
    return publicJson({ error: "Wix app not configured" }, { status: 503 });
  }

  const authHeader = request.headers.get("authorization")?.trim() || "";
  if (!authHeader) {
    return publicJson({ error: "Authorization required" }, { status: 401 });
  }

  const instanceId =
    (await resolveWixInstanceToken(authHeader)) ||
    (await resolveWixInstanceToken(authHeader.replace(/^Bearer\s+/i, "").trim()));
  if (!instanceId) {
    return publicJson({ error: "Invalid Wix token" }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return publicJson({ error: "Invalid body" }, { status: 400 });
  }

  const site = await prisma.site.findFirst({
    where: { wixToken: { instanceId } },
    select: { id: true },
  });
  if (!site) {
    return publicJson({ error: "Site not linked" }, { status: 404 });
  }

  const d = parsed.data;
  const widget = await prisma.wixWidgetConfig.upsert({
    where: { siteId_widgetKey: { siteId: site.id, widgetKey: d.widgetKey } },
    create: {
      siteId: site.id,
      widgetKey: d.widgetKey,
      label: d.label || "Booking widget",
      useWorkspaceBrand: d.useWorkspaceBrand ?? true,
      themeKey: d.themeKey ?? undefined,
      accent: d.accent ?? undefined,
      calendarStyle: d.calendarStyle ?? undefined,
      layout: d.layout ?? undefined,
      stripWidthPx: d.stripWidthPx ?? undefined,
    },
    update: {
      ...(d.useWorkspaceBrand !== undefined ? { useWorkspaceBrand: d.useWorkspaceBrand } : {}),
      ...(d.themeKey !== undefined ? { themeKey: d.themeKey } : {}),
      ...(d.accent !== undefined ? { accent: d.accent } : {}),
      ...(d.calendarStyle !== undefined ? { calendarStyle: d.calendarStyle } : {}),
      ...(d.layout !== undefined ? { layout: d.layout } : {}),
      ...(d.stripWidthPx !== undefined ? { stripWidthPx: d.stripWidthPx } : {}),
      ...(d.label !== undefined ? { label: d.label } : {}),
    },
  });

  return publicJson({ ok: true, widget });
}
