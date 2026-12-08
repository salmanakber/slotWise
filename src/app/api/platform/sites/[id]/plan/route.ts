import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { PlanTier } from "@prisma/client";
import { z } from "zod";
import { authOptions, isPlatformRole } from "@/lib/auth";
import { assignSitePlanTier } from "@/lib/billing-bypass";
import { prisma } from "@/lib/prisma";
import { entitlementsForTier } from "@/lib/plan-entitlements";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  tier: z.enum(["FREE", "PRO", "BUSINESS", "AGENCY"]),
});

/**
 * Platform owner: assign any plan to any site, bypassing Stripe billing.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user || !isPlatformRole(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan tier" }, { status: 400 });
  }

  try {
    const site = await prisma.site.findUnique({
      where: { id },
      select: { id: true, name: true, publicKey: true, plan: { select: { tier: true } } },
    });
    if (!site) {
      return NextResponse.json({ error: "Site not found" }, { status: 404 });
    }

    const plan = await assignSitePlanTier([site.id], parsed.data.tier as PlanTier, {
      reason: "platform_admin",
      actorEmail: session.user.email ?? null,
      previousTier: site.plan?.tier ?? null,
    });

    return NextResponse.json({
      ok: true,
      id: site.id,
      publicKey: site.publicKey,
      name: site.name,
      tier: plan!.tier,
      label: entitlementsForTier(plan!.tier).label,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not assign plan" },
      { status: 500 },
    );
  }
}
