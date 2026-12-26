import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { createAdminLanguage, listAdminLanguages } from "@/lib/services/adminLanguageService";
import {
  adminLanguageFormSchema,
  languageQuerySchema,
} from "@/lib/validations/admin-language-form";

/**
 * GET /api/admin/languages - List supported languages with pagination, search, and sort
 */
export const GET = defineRoute(
  { auth: "admin", query: languageQuerySchema },
  async ({ query: listQuery }) => {
    const { page, limit } = listQuery;
    const supabase = await createRouteHandlerClient();
    const result = await listAdminLanguages(supabase, listQuery);
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

    const { languages, totalCount } = result;
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      languages,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  }
);

/**
 * POST /api/admin/languages - Create a new supported language
 */
export const POST = defineRoute(
  { auth: "admin", body: adminLanguageFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminLanguage(supabase, body);
    if (result.status === "conflict") throw conflict("A language with this code already exists");
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to create language" }, { status: 500 });
    }
    return NextResponse.json({ language: result.language }, { status: 201 });
  }
);
