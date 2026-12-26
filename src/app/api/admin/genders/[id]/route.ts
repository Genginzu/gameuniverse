import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { failureResponse } from "@/lib/api/adminGameResponse";
import { adminGenderFormSchema } from "@/lib/validations/admin-gender-form";
import {
  deleteAdminGender,
  getAdminGender,
  updateAdminGender,
} from "@/lib/services/admin-genders/adminGenderDetail";

/**
 * GET /api/admin/genders/[id] - Get a single gender with all translations and character count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const result = await getAdminGender(supabase, params.id);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ gender: result.value });
});

/**
 * PUT /api/admin/genders/[id] - Update gender slug and translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminGenderFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminGender(supabase, params.id, body);
    if (!result.ok) return failureResponse(result);
    return NextResponse.json({ gender: result.value });
  }
);

/**
 * DELETE /api/admin/genders/[id] - Delete a gender
 * Characters FK is ON DELETE SET NULL so no manual cleanup needed.
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminGender(supabase, params.id);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ success: true, characterCount: result.value.characterCount });
});
