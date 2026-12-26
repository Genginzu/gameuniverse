import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminDescriptorFormSchema } from "@/lib/validations/admin-descriptor-form";
import {
  createAdminDescriptor,
  listAdminDescriptors,
} from "@/lib/services/admin-age-classifications/descriptors";
import { ratingSystemExists } from "@/lib/services/admin-age-classifications/ratingSystems";

/**
 * GET /api/admin/age-classifications/[id]/descriptors
 * Fetch all content descriptors for a rating system
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { id } = params;
  const search = new URL(request.url).searchParams.get("search") ?? "";
  const supabase = await createRouteHandlerClient();
  if (!(await ratingSystemExists(supabase, id))) throw notFound("Rating system not found");

  const result = await listAdminDescriptors(supabase, id, search);
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ descriptors: result.descriptors });
});

/**
 * POST /api/admin/age-classifications/[id]/descriptors
 * Create a new content descriptor with translations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminDescriptorFormSchema },
  async ({ params, body }) => {
    const { id } = params;
    const supabase = await createRouteHandlerClient();
    if (!(await ratingSystemExists(supabase, id))) throw notFound("Rating system not found");

    const result = await createAdminDescriptor(supabase, id, body);
    if (result.status === "conflict") {
      throw conflict("A content descriptor with this code already exists in this system");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ descriptor: result.descriptor }, { status: 201 });
  }
);
