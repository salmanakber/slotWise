import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { siteBootstrapPayload } from "@/lib/designer/site";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const auth = await requireDesignerAuth(request, {
    webflowSiteId: url.searchParams.get("webflowSiteId"),
    publicKey: url.searchParams.get("publicKey"),
  });
  if (!auth.ok) return auth.response;

  return designerJson(request, await siteBootstrapPayload(auth.site));
}
