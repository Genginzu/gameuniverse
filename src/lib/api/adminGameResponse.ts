import "server-only";
import { NextResponse } from "next/server";
import { conflict, notFound } from "@/lib/api/route";
import type { AdminGameFailure, AdminGameResult } from "@/lib/services/admin-games/result";

/** Not found / conflict become route errors; other failures answer `{ error, details? }` 500. */
export function failureResponse(failure: AdminGameFailure): NextResponse {
  if (failure.reason === "not_found") throw notFound(failure.message);
  if (failure.reason === "conflict") throw conflict(failure.message);
  const body =
    failure.details === undefined
      ? { error: failure.message }
      : { error: failure.message, details: failure.details };
  return NextResponse.json(body, { status: 500 });
}

/** Serializes a successful service result, or maps its failure. */
export function resultResponse<T>(result: AdminGameResult<T>, status = 200): NextResponse {
  if (!result.ok) return failureResponse(result);
  return status === 200
    ? NextResponse.json(result.value)
    : NextResponse.json(result.value, { status });
}
