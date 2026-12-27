import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import {
  listLibrarySyncCandidates,
  syncLibraryCandidates,
  type SyncCandidate,
} from "@/lib/services/librarySyncCron";
import { bearerToken, safeEqual } from "@/lib/utils/safeEqual";

const MAX_USERS_PER_RUN = 50;

export const maxDuration = 300;

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (
    safeEqual(bearerToken(request.headers.get("authorization")), secret) ||
    safeEqual(request.headers.get("x-cron-secret"), secret)
  );
}

export const GET = handler;
export const POST = handler;

async function handler(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();

  let candidates: SyncCandidate[];
  try {
    candidates = await listLibrarySyncCandidates(admin, MAX_USERS_PER_RUN);
  } catch (error) {
    logger.error("cron sync-libraries select failed", { error });
    return NextResponse.json({ error: "Query failed" }, { status: 500 });
  }

  return NextResponse.json(await syncLibraryCandidates(admin, candidates));
}
