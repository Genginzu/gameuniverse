/**
 * Types for webhook event diff comparison between IGDB payload and local DB.
 */

import type { WebhookEventStatus } from "@/types/webhooks";

/**
 * Outcome of a single field (same values as the processor's decisions):
 * - unchanged: IGDB and local hold the same data
 * - filled: local field was empty, or IGDB only adds items, value written automatically
 * - review: IGDB would drop or replace existing local data, an admin must decide
 * - kept: IGDB sends nothing, local data kept
 * - overwritten: an admin chose to replace local data with IGDB
 */
export type DiffFieldStatus = "unchanged" | "filled" | "review" | "kept" | "overwritten";

/** A single field diff entry */
export interface DiffField {
  field: string;
  label: string;
  igdbValue: string | null;
  localValue: string | null;
  /** Item count for list fields shown as a number (screenshots, similar games...) */
  igdbCount?: number;
  localCount?: number;
  status: DiffFieldStatus;
  /** True if this field has an admin override in game_field_overrides */
  hasOverride: boolean;
}

/** Full diff result for a webhook event */
export interface WebhookDiffResult {
  eventId: string;
  eventStatus: WebhookEventStatus;
  gameId: string;
  gameName: string;
  igdbId: number;
  fields: DiffField[];
  /** Number of fields written from IGDB (filled or overwritten) */
  changedCount: number;
  /** Number of fields waiting for an admin decision */
  reviewCount: number;
}

/** Result of applying webhook changes */
export interface ApplyDiffResult {
  success: boolean;
  appliedFields: string[];
  skippedFields: string[];
  error?: string;
}
