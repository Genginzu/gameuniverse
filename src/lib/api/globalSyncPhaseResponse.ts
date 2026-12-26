/** HTTP shape shared by the admin global sync phase routes. */
import "server-only";
import { NextResponse } from "next/server";
import type { GlobalSyncPhaseResult } from "@/lib/services/global-sync/phaseBatch";

export function phaseResponse<R>(result: GlobalSyncPhaseResult<R>): NextResponse {
  if (result.status === "fetch_failed") {
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
  const { results, done, remaining } = result;
  return NextResponse.json({ results, done, remaining });
}
