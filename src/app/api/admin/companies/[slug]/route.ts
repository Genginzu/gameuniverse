import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminCompanyFormSchema } from "@/lib/validations/admin-company-form";
import {
  deleteAdminCompany,
  getAdminCompany,
  updateAdminCompany,
} from "@/lib/services/admin-companies/companyDetail";

/**
 * GET /api/admin/companies/[slug] - Get a single company with translations and game count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const company = await getAdminCompany(supabase, params.slug);
  if (!company) throw notFound("Company not found");
  return NextResponse.json({ company });
});

// Validation schema for PUT body (slug is immutable, not in body)
const updateCompanySchema = adminCompanyFormSchema.omit({ slug: true });

/**
 * PUT /api/admin/companies/[slug] - Update a company with translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: updateCompanySchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminCompany(supabase, params.slug, body);
    if (result.status === "not_found") throw notFound("Company not found");
    if (result.status === "conflict") {
      throw conflict("A company with this name already exists");
    }
    if (result.status === "translations_failed") {
      return NextResponse.json(
        { error: "Company saved but its descriptions could not be saved" },
        { status: 500 }
      );
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to update company" }, { status: 500 });
    }
    return NextResponse.json({ company: result.company });
  }
);

/**
 * DELETE /api/admin/companies/[slug] - Delete a company
 * Supports ?force=true to delete even if the company is used by games
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminCompany(supabase, params.slug, force);

  if (result.status === "not_found") throw notFound("Company not found");
  if (result.status === "in_use") {
    throw conflict("Company is in use", {
      type: "IN_USE",
      usageCount: result.gameCount,
      message: `This company is used by ${result.gameCount} game(s). Use ?force=true to delete anyway.`,
    });
  }
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
