import { z } from "zod";
import {
  designerJson,
  designerOptions,
  exchangeDesignerIdToken,
} from "@/lib/designer-auth";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  idToken: z.string().min(20),
  webflowSiteId: z.string().min(1),
});

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

/**
 * Exchange `webflow.getIdToken()` for a short-lived Slotwise designer session JWT.
 * All other /api/designer/* routes require Authorization: Bearer <session>.
 */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return designerJson(request, { error: "idToken and webflowSiteId required" }, { status: 400 });
  }

  const result = await exchangeDesignerIdToken(parsed.data);
  if (result.status !== 200) {
    return designerJson(
      request,
      {
        error: result.error,
        reconnect: "reconnect" in result ? result.reconnect : undefined,
      },
      { status: result.status },
    );
  }

  return designerJson(request, {
    ok: true,
    token: result.token,
    expiresAt: result.expiresAt,
    expiresIn: result.expiresIn,
    site: result.site,
    user: result.user,
  });
}
