import { NextResponse } from "next/server";

import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { revalidateFranchisePages } from "@/lib/isr/revalidatePages";
import {
  deleteAdminFranchise,
  getAdminFranchise,
  saveAdminFranchise,
} from "@/lib/services/adminFranchiseService";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { adminFranchiseFormSchema } from "@/lib/validations/admin-franchise-form";

/** GET /api/admin/franchises/[id] — a franchise with its descriptions. */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const franchise = await getAdminFranchise(supabase, params.id);
  if (!franchise) throw notFound("Franchise not found");
  return NextResponse.json({ franchise });
});

/**
 * PUT /api/admin/franchises/[id] — updates name, slug and descriptions. IGDB
 * franchises keep their name and slug: the next sync would overwrite them.
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminFranchiseFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const existing = await getAdminFranchise(supabase, params.id);
    if (!existing) throw notFound("Franchise not found");
    const form = existing.igdbId ? { ...body, name: existing.name, slug: existing.slug } : body;
    const franchise = await saveAdminFranchise(supabase, form, params.id);
    if (!franchise) throw conflict("A franchise with this slug already exists");
    revalidateFranchisePages([existing.slug, franchise.slug]);
    return NextResponse.json({ franchise });
  }
);

/** DELETE /api/admin/franchises/[id] — game links and descriptions cascade. */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const existing = await getAdminFranchise(supabase, params.id);
  if (!existing) throw notFound("Franchise not found");
  await deleteAdminFranchise(supabase, params.id);
  revalidateFranchisePages([existing.slug]);
  return NextResponse.json({ success: true });
});
