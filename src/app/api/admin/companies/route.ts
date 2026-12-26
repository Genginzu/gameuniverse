import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { companyQuerySchema, adminCompanyFormSchema } from "@/lib/validations/admin-company-form";
import { createAdminCompany, listAdminCompanies } from "@/lib/services/admin-companies/companyList";

/**
 * GET /api/admin/companies - List companies with pagination, search, sort, and game count
 */
export const GET = defineRoute({ auth: "admin", query: companyQuerySchema }, async ({ query }) => {
  const { page, limit } = query;
  const supabase = await createRouteHandlerClient();
  const result = await listAdminCompanies(supabase, query);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

  const { companies, totalCount } = result;
  const totalPages = Math.ceil(totalCount / limit);
  return NextResponse.json({
    companies,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      limit,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  });
});

/**
 * POST /api/admin/companies - Create a new company
 */
export const POST = defineRoute(
  { auth: "admin", body: adminCompanyFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminCompany(supabase, body);
    if (result.status === "conflict") {
      throw conflict("A company with this name or slug already exists");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to create company" }, { status: 500 });
    }
    return NextResponse.json({ company: result.company }, { status: 201 });
  }
);
