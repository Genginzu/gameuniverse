import { NextResponse } from "next/server";
import { defineRoute, notFound } from "@/lib/api/route";
import { countAdminUsage, type AdminUsageSpec } from "@/lib/services/adminUsageService";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export type { AdminUsageSpec };

/** GET handler answering `{ usageCount }` for an admin reference entity, 404 when unknown. */
export function createAdminUsageRoute(spec: AdminUsageSpec) {
  return defineRoute({ auth: "admin" }, async ({ params }) => {
    const supabase = await createRouteHandlerClient();
    const usageCount = await countAdminUsage(supabase, spec, params[spec.param]);
    if (usageCount === null) throw notFound("Not found");
    return NextResponse.json({ usageCount });
  });
}
