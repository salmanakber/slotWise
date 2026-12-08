import { designerJson, designerOptions, requireDesignerAuth } from "@/lib/designer-auth";
import { THEMES } from "@/lib/themes";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: Request) {
  return designerOptions(request);
}

export async function GET(request: Request) {
  const auth = await requireDesignerAuth(request);
  if (!auth.ok) return auth.response;
  return designerJson(request, { themes: THEMES });
}
