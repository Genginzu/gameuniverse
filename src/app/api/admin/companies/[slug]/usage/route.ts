import { NextResponse } from "next/server";
import { defineRoute, notFound } from "@/lib/api/route";
import { getAdminCompanyUsage } from "@/lib/services/admin-companies/companyDetail";
import { createRouteHandlerClient } from "@/lib/supabase-server";

/** GET /api/admin/companies/[slug]/usage - Number of distinct games linked to the company. */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const usageCount = await getAdminCompanyUsage(supabase, params.slug);
  if (usageCount === null) throw notFound("Not found");
  return NextResponse.json({ usageCount });
});
