import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { createAdminRole, listAdminRoles } from "@/lib/services/adminRoleService";
import { roleQuerySchema, adminRoleFormSchema } from "@/lib/validations/admin-role-form";

/**
 * GET /api/admin/roles - List roles with pagination, search, sort, and character count
 */
export const GET = defineRoute({ auth: "admin", query: roleQuerySchema }, async ({ query }) => {
  const { page, limit } = query;
  const supabase = await createRouteHandlerClient();
  const result = await listAdminRoles(supabase, query);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

  const { roles, totalCount } = result;
  const totalPages = Math.ceil(totalCount / limit);
  return NextResponse.json({
    roles,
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
 * POST /api/admin/roles - Create a new role with translations
 */
export const POST = defineRoute({ auth: "admin", body: adminRoleFormSchema }, async ({ body }) => {
  const supabase = await createRouteHandlerClient();
  const result = await createAdminRole(supabase, body);
  if (result.status === "conflict") throw conflict("A role with this slug already exists");
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ role: result.role }, { status: 201 });
});
