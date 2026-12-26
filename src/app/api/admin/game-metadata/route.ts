import { NextResponse } from "next/server";
import { z } from "zod";

import { defineRoute } from "@/lib/api/route";
import {
  listMetadataOptions,
  searchMetadataOptions,
  SEARCHABLE_METADATA_TABLES,
} from "@/lib/services/admin-games/gameMetadataOptions";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  kind: z.enum(SEARCHABLE_METADATA_TABLES).optional(),
  q: z.string().trim().max(100).optional(),
});

/**
 * GET /api/admin/game-metadata — themes, game modes and perspectives of the
 * admin game form. `?kind=franchises&q=witch` searches a large reference
 * table (franchises, series, game_engines, keywords) by name.
 */
export const GET = defineRoute({ auth: "admin", query: querySchema }, async ({ query }) => {
  const supabase = await createRouteHandlerClient();

  if (query.kind) {
    if (!query.q) return NextResponse.json({ items: [] });
    const items = await searchMetadataOptions(supabase, query.kind, query.q);
    if (!items) return NextResponse.json({ error: "Failed to search metadata" }, { status: 500 });
    return NextResponse.json({ items });
  }

  const options = await listMetadataOptions(supabase);
  if (!options) return NextResponse.json({ error: "Failed to fetch metadata" }, { status: 500 });
  return NextResponse.json(options);
});
