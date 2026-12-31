import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { loadCharacterSummaries } from "@/lib/services/admin-characters/characterSummaries";

const summariesQuerySchema = z.object({
  ids: z
    .string()
    .transform((value) => [...new Set(value.split(",").filter(Boolean))])
    .pipe(z.array(z.string().uuid()).min(1).max(100)),
  locale: z.string().length(2).default("fr"),
});

/**
 * GET /api/admin/characters/summaries?ids=<uuid>,<uuid>&locale=fr
 * Id, slug, name and image of up to 100 characters (relationships picker),
 * in the order of `ids`; unknown ids are left out.
 */
export const GET = defineRoute(
  { auth: "admin", query: summariesQuerySchema },
  async ({ query }) => {
    const supabase = await createRouteHandlerClient();
    const characters = await loadCharacterSummaries(supabase, query.ids, query.locale);
    if (!characters) {
      return NextResponse.json({ error: "Failed to load characters" }, { status: 500 });
    }
    return NextResponse.json({ characters });
  }
);
