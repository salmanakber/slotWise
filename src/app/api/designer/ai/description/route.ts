import { z } from "zod";
import { generateEventDescription } from "@/lib/ai-description";
import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { canUse, entitlementsForTier } from "@/lib/plan-entitlements";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

const schema = z.object({
  webflowSiteId: z.string().optional(),
  publicKey: z.string().optional(),
  title: z.string().min(1),
  category: z.string().optional().nullable(),
  durationMin: z.number().int().optional(),
  locationType: z.string().optional(),
  tone: z.enum(["professional", "friendly", "premium", "concise"]).optional(),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const auth = await requireDesignerAuth(request, {
      webflowSiteId: body.webflowSiteId,
      publicKey: body.publicKey,
    });
    if (!auth.ok) return auth.response;

    const tier = auth.site.plan?.tier ?? "FREE";
    const ent = entitlementsForTier(tier);
    if (!canUse(tier, "ai_descriptions")) {
      return designerJson(
        request,
        {
          error: "AI descriptions are a Pro feature",
          upgrade: true,
          entitlements: ent,
        },
        { status: 402 },
      );
    }

    const result = await generateEventDescription(body);
    return designerJson(request, result);
  } catch (e) {
    return designerJson(
      request,
      { error: e instanceof Error ? e.message : "Failed" },
      { status: 400 },
    );
  }
}
