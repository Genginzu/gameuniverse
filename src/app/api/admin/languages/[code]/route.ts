import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import {
  deleteAdminLanguage,
  getAdminLanguage,
  updateAdminLanguage,
} from "@/lib/services/adminLanguageService";

// Validation schema for PUT body (code is not modifiable)
const updateLanguageSchema = z.object({
  name: z
    .string()
    .min(1, "Le nom est requis")
    .max(100, "Le nom ne peut pas dépasser 100 caractères"),
  native_name: z
    .string()
    .max(100, "Le nom natif ne peut pas dépasser 100 caractères")
    .optional()
    .or(z.literal("")),
});

/**
 * GET /api/admin/languages/[code] - Get a single language by code
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const language = await getAdminLanguage(supabase, params.code);
  if (!language) throw notFound("Language not found");
  return NextResponse.json({ language });
});

/**
 * PUT /api/admin/languages/[code] - Update a language (name and native_name only, code is immutable)
 */
export const PUT = defineRoute(
  { auth: "admin", body: updateLanguageSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminLanguage(supabase, params.code, body);
    if (result.status === "not_found") throw notFound("Language not found");
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to update language" }, { status: 500 });
    }
    return NextResponse.json({ language: result.language });
  }
);

/**
 * DELETE /api/admin/languages/[code] - Delete a language
 * Supports ?force=true to delete even if the language is used by games
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminLanguage(supabase, params.code, force);

  if (result.status === "not_found") throw notFound("Language not found");
  if (result.status === "in_use") {
    throw conflict("Language is in use", {
      type: "IN_USE",
      usageCount: result.usageCount,
      message: `This language is used by ${result.usageCount} game(s). Use ?force=true to delete anyway.`,
    });
  }
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
