import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getCalendarMonthMatches } from "@/lib/services/esport/calendarMatches";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const month = new URL(request.url).searchParams.get("month");
  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    throw validationError(undefined, "Parameter 'month' is required (format: YYYY-MM)");
  }

  try {
    const matches = await getCalendarMonthMatches(getSupabaseAdmin(), month);
    return NextResponse.json({ matches });
  } catch (error) {
    logger.error("Error in esport calendar matches API", { error });
    return NextResponse.json({ error: "Failed to fetch calendar matches" }, { status: 500 });
  }
});
