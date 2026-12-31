/** Loads a webhook update event and the local game it targets, then diffs them. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  fetchLocalArtworks,
  fetchLocalCompanies,
  fetchLocalGenres,
  fetchLocalPlatforms,
  fetchLocalScreenshots,
  fetchLocalSimilarGamesCount,
  fetchLocalVideos,
} from "@/lib/services/webhook-diff-helpers";
import { buildWebhookDiffFields, type LocalGameSnapshot } from "@/lib/services/webhookDiffFields";
import { storedDiffToFields } from "@/lib/services/webhookStoredDiff";
import type { DiffField, WebhookDiffResult } from "@/types/webhook-diff";
import type { WebhookEventStatus } from "@/types/webhooks";

export type WebhookDiffOutcome =
  | { status: "ok"; result: WebhookDiffResult }
  | { status: "event_not_found" }
  | { status: "not_update" }
  | { status: "no_game" }
  | { status: "game_not_found" };

interface GameTranslation {
  title: string;
  description: string | null;
  language_code: string;
}

async function fetchOverrides(supabase: SupabaseClient, gameId: string) {
  const { data: overrides } = await supabase
    .from("game_field_overrides")
    .select("field_name")
    .eq("game_id", gameId);
  return new Set((overrides ?? []).map((o: { field_name: string }) => o.field_name as string));
}

async function loadLocalSnapshot(
  supabase: SupabaseClient,
  gameId: string,
  game: Record<string, unknown>,
  enTrans: GameTranslation | undefined
): Promise<LocalGameSnapshot> {
  const overrides = await fetchOverrides(supabase, gameId);
  const [genres, platforms, companies, screenshots, artworks, videos, similarCount] =
    await Promise.all([
      fetchLocalGenres(supabase, gameId),
      fetchLocalPlatforms(supabase, gameId),
      fetchLocalCompanies(supabase, gameId),
      fetchLocalScreenshots(supabase, gameId),
      fetchLocalArtworks(supabase, gameId),
      fetchLocalVideos(supabase, gameId),
      fetchLocalSimilarGamesCount(supabase, gameId),
    ]);
  return {
    game,
    enTitle: enTrans?.title ?? null,
    enDescription: enTrans?.description ?? null,
    overrides,
    genres,
    platforms,
    companies,
    screenshots,
    artworks,
    videos,
    similarCount,
  };
}

export async function computeWebhookEventDiff(
  supabase: SupabaseClient,
  eventId: string
): Promise<WebhookDiffOutcome> {
  const { data: event, error: eventError } = await supabase
    .from("igdb_webhook_events")
    .select("*")
    .eq("id", eventId)
    .single();
  if (eventError || !event) return { status: "event_not_found" };
  if (event.event_type !== "update") return { status: "not_update" };
  if (!event.game_id) return { status: "no_game" };

  const gameId = event.game_id as string;
  const { data: game, error: gameError } = await supabase
    .from("games")
    .select("*, game_translations(title, description, language_code)")
    .eq("id", gameId)
    .single();
  if (gameError || !game) return { status: "game_not_found" };

  const translations = (game.game_translations ?? []) as GameTranslation[];
  const enTrans = translations.find((t) => t.language_code === "en");
  const fields: DiffField[] =
    storedDiffToFields(event.field_diff) ??
    buildWebhookDiffFields(
      event.payload as Record<string, unknown>,
      await loadLocalSnapshot(supabase, gameId, game, enTrans)
    );

  return {
    status: "ok",
    result: {
      eventId,
      eventStatus: event.status as WebhookEventStatus,
      gameId,
      gameName: enTrans?.title ?? (game.slug as string) ?? "Unknown",
      igdbId: event.igdb_id as number,
      fields,
      changedCount: fields.filter((f) => f.status === "filled" || f.status === "overwritten")
        .length,
      reviewCount: fields.filter((f) => f.status === "review").length,
    },
  };
}
