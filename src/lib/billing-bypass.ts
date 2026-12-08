import { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Users / emails that may change site plans without Stripe Checkout.
 * Used for Marketplace review access (Webflow Finding 1).
 */
export const BILLING_BYPASS_EMAILS = new Set([
  "pablo.miranda@webflow.com",
  "slmnakber@gmail.com",
]);

export function normalizeEmail(email?: string | null): string | null {
  if (!email || typeof email !== "string") return null;
  const n = email.trim().toLowerCase();
  return n || null;
}

export function isBillingBypassEmail(email?: string | null): boolean {
  const n = normalizeEmail(email);
  return Boolean(n && BILLING_BYPASS_EMAILS.has(n));
}

/** Default unlocked plan for billing-bypass accounts (reviewers). */
export const BILLING_BYPASS_DEFAULT_TIER = PlanTier.AGENCY;

/**
 * Assign a plan tier to a site (no Stripe). Used by platform admin and bypass users.
 */
export async function assignSitePlanTier(
  siteIds: string[],
  tier: PlanTier,
  meta?: Record<string, unknown>,
) {
  if (!siteIds.length) return null;
  const plan = await prisma.plan.findUnique({ where: { tier } });
  if (!plan) throw new Error(`Plan ${tier} not found`);

  await prisma.site.updateMany({
    where: { id: { in: siteIds } },
    data: { planId: plan.id },
  });

  await prisma.auditLog.createMany({
    data: siteIds.map((siteId) => ({
      scope: "PLATFORM" as const,
      action: "plan.assigned",
      siteId,
      meta: { tier, planId: plan.id, billingBypass: true, ...meta },
    })),
  });

  return plan;
}

/** On install: unlock Agency for billing-bypass owners so paid features are reviewable. */
export async function ensureBypassOwnerUnlocked(
  email: string | null | undefined,
  siteIds: string[],
) {
  if (!isBillingBypassEmail(email) || !siteIds.length) return;
  await assignSitePlanTier(siteIds, BILLING_BYPASS_DEFAULT_TIER, {
    reason: "billing_bypass_install",
    email: normalizeEmail(email),
  });
}
