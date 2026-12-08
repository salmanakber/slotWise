import { PlanTier } from "@prisma/client";

export type EntitlementKey =
  | "events"
  | "ai_descriptions"
  | "ai_calendar_chat"
  | "import_export"
  | "categories"
  | "featured_events"
  | "buffers"
  | "capacity"
  | "online_location"
  | "canvas_embed"
  | "publish"
  | "analytics"
  | "staff"
  | "waitlist"
  | "deposits"
  | "themes"
  | "sms";

type TierLimits = {
  eventsLimit: number | null;
  /** Monthly booking allowance; null = unlimited */
  bookingsLimit: number | null;
  staffLimit: number | null;
  themesLimit: number;
  /** Wix Site Widgets only — how many booking blocks per site; null = unlimited */
  wixWidgetsLimit: number | null;
  features: EntitlementKey[];
  upgradeTo: PlanTier;
  label: string;
  priceLabel: string;
};

const ALL_FEATURES: EntitlementKey[] = [
  "events",
  "ai_descriptions",
  "ai_calendar_chat",
  "import_export",
  "categories",
  "featured_events",
  "buffers",
  "capacity",
  "online_location",
  "canvas_embed",
  "publish",
  "analytics",
  "staff",
  "waitlist",
  "deposits",
  "themes",
  "sms",
];

const TIER: Record<PlanTier, TierLimits> = {
  FREE: {
    eventsLimit: 3,
    bookingsLimit: 25,
    staffLimit: 1,
    themesLimit: 2,
    wixWidgetsLimit: 1,
    features: ["events", "canvas_embed", "publish", "themes", "staff"],
    upgradeTo: PlanTier.PRO,
    label: "Free",
    priceLabel: "$0",
  },
  PRO: {
    eventsLimit: 25,
    bookingsLimit: 500,
    staffLimit: 3,
    themesLimit: 4,
    wixWidgetsLimit: 5,
    features: [
      "events",
      "canvas_embed",
      "publish",
      "themes",
      "ai_descriptions",
      "import_export",
      "categories",
      "buffers",
      "deposits",
      "analytics",
      "staff",
      "online_location",
      "sms",
    ],
    upgradeTo: PlanTier.BUSINESS,
    label: "Pro",
    priceLabel: "$15/mo",
  },
  BUSINESS: {
    eventsLimit: null,
    bookingsLimit: null,
    staffLimit: 15,
    themesLimit: 8,
    wixWidgetsLimit: 25,
    features: [
      "events",
      "canvas_embed",
      "publish",
      "themes",
      "ai_descriptions",
      "ai_calendar_chat",
      "import_export",
      "categories",
      "featured_events",
      "buffers",
      "capacity",
      "online_location",
      "deposits",
      "analytics",
      "staff",
      "waitlist",
      "sms",
    ],
    upgradeTo: PlanTier.AGENCY,
    label: "Business",
    priceLabel: "$39/mo",
  },
  AGENCY: {
    eventsLimit: null,
    bookingsLimit: null,
    staffLimit: null,
    themesLimit: 8,
    wixWidgetsLimit: null,
    features: [...ALL_FEATURES],
    upgradeTo: PlanTier.AGENCY,
    label: "Agency",
    priceLabel: "$99/mo",
  },
};

const TIER_ORDER: PlanTier[] = [
  PlanTier.FREE,
  PlanTier.PRO,
  PlanTier.BUSINESS,
  PlanTier.AGENCY,
];

function lowestTierForFeature(feature: EntitlementKey): PlanTier {
  for (const t of TIER_ORDER) {
    if (TIER[t].features.includes(feature)) return t;
  }
  return PlanTier.AGENCY;
}

export function entitlementsForTier(tier: PlanTier | string | null | undefined) {
  const key = (tier as PlanTier) in TIER ? (tier as PlanTier) : PlanTier.FREE;
  const cfg = TIER[key];
  const allowed = new Set(cfg.features);
  const gates = Object.fromEntries(
    ALL_FEATURES.map((f) => {
      const needed = lowestTierForFeature(f);
      return [
        f,
        {
          allowed: allowed.has(f),
          upgradeTo: needed,
          upgradeLabel: TIER[needed].label,
        },
      ];
    }),
  ) as Record<
    EntitlementKey,
    { allowed: boolean; upgradeTo: PlanTier; upgradeLabel: string }
  >;

  return {
    tier: key,
    label: cfg.label,
    priceLabel: cfg.priceLabel,
    eventsLimit: cfg.eventsLimit,
    bookingsLimit: cfg.bookingsLimit,
    staffLimit: cfg.staffLimit,
    themesLimit: cfg.themesLimit,
    wixWidgetsLimit: cfg.wixWidgetsLimit,
    upgradeTo: cfg.upgradeTo,
    upgradeUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://slotwise.hindaralabs.com"}/dashboard/plans`,
    gates,
  };
}

export function canUse(tier: PlanTier | string | null | undefined, feature: EntitlementKey) {
  return entitlementsForTier(tier).gates[feature].allowed;
}
