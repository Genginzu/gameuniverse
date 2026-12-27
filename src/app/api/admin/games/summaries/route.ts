import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { loadGameSummaries } from "@/lib/services/admin-games/gameSummaries";

const summariesQuerySchema = z.object({
  ids: z
    .string()
    .transform((value) => [...new Set(value.split(",").filter(Boolean))])
    .pipe(z.array(z.string().uuid()).min(1).max(100)),
  locale: z.string().max(10).default("fr"),
});

/**
 * GET /api/admin/games/summaries?ids=<uuid>,<uuid>&locale=fr
 * Id, slug, title and cover of up to 100 games in one query (admin pickers),
 * in the order of `ids`; unknown ids are left out.
 */
export const GET = defineRoute(
  { auth: "admin", query: summariesQuerySchema },
  async ({ query }) => {
    const supabase = await createRouteHandlerClient();
    const summaries = await loadGameSummaries(supabase, query.ids, query.locale);
    const games = query.ids.flatMap((id) => {
      const summary = summaries.get(id);
      return summary ? [summary] : [];
    });
    return NextResponse.json({ games });
  }
);
