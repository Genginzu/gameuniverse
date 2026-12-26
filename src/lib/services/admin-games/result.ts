import "server-only";
import type { createRouteHandlerClient } from "@/lib/supabase-server";

/** Cookie-aware Supabase client used by the admin games services. */
export type AdminGamesClient = Awaited<ReturnType<typeof createRouteHandlerClient>>;

/** An expected failure the route maps to an HTTP response. */
export type AdminGameFailure =
  | { ok: false; reason: "not_found"; message: string }
  | { ok: false; reason: "conflict"; message: string }
  | { ok: false; reason: "error"; message: string; details?: unknown };

export type AdminGameResult<T> = { ok: true; value: T } | AdminGameFailure;

export const succeed = <T>(value: T): AdminGameResult<T> => ({ ok: true, value });

export const notFoundFailure = (message: string): AdminGameFailure => ({
  ok: false,
  reason: "not_found",
  message,
});

export const conflictFailure = (message: string): AdminGameFailure => ({
  ok: false,
  reason: "conflict",
  message,
});

export const errorFailure = (message: string, details?: unknown): AdminGameFailure =>
  details === undefined
    ? { ok: false, reason: "error", message }
    : { ok: false, reason: "error", message, details };
