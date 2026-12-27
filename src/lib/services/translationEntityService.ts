/**
 * Admin translation actions on one entity (`/api/admin/translations/*`): existence check,
 * AI translation of an entity, and the translation stats cache.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { translateFields } from "@/lib/services/aiTranslateService";
import {
  getSourceText,
  isTranslationComplete,
  upsertTranslation,
} from "@/lib/services/translationService";
import { tableByName } from "@/lib/utils/tableByName";
import { ENTITY_TABLE_MAP, type EntityType } from "@/types/admin-translations";

export async function translationEntityExists(
  supabase: SupabaseClient,
  entityType: EntityType,
  entityId: string
): Promise<boolean> {
  const { data: entity, error } = await tableByName(supabase, ENTITY_TABLE_MAP[entityType])
    .select("id")
    .eq("id", entityId)
    .single();
  return !error && !!entity;
}

/** refresh_translation_stats is service_role only (migration 20261018000013). */
export async function refreshTranslationStats(admin: SupabaseClient) {
  const { error } = await admin.rpc("refresh_translation_stats");
  return error;
}

export interface TranslationStat {
  entityType: unknown;
  language: unknown;
  total: unknown;
  complete: unknown;
  partial: unknown;
  missing: unknown;
  percentage: unknown;
}

/** Reads the pre-computed stats; returns the query error on failure. */
export async function readTranslationStats(
  supabase: SupabaseClient
): Promise<{ stats: TranslationStat[]; error: null } | { stats: null; error: unknown }> {
  const { data, error } = await supabase
    .from("translation_stats_cache")
    .select("entity_type, language_code, total, complete, partial, missing, percentage");
  if (error) return { stats: null, error };
  const stats = ((data || []) as Record<string, unknown>[]).map((row) => ({
    entityType: row.entity_type,
    language: row.language_code,
    total: row.total,
    complete: row.complete,
    partial: row.partial,
    missing: row.missing,
    percentage: row.percentage,
  }));
  return { stats, error: null };
}

export interface TranslateEntityInput {
  entityType: EntityType;
  entityId: string;
  targetLang: string;
  /** Called only once the entity and its source text are found. */
  resolveModel: () => Promise<string>;
  saveToDb: boolean;
}

export type TranslateEntityResult =
  | { status: "translated"; translatedFields: Record<string, string> }
  | { status: "not_found" }
  | { status: "no_source" };

/** AI errors (timeout, gateway) are thrown to the caller. */
export async function translateEntity(
  supabase: SupabaseClient,
  input: TranslateEntityInput
): Promise<TranslateEntityResult> {
  const { entityType, entityId, targetLang } = input;
  if (!(await translationEntityExists(supabase, entityType, entityId))) {
    return { status: "not_found" };
  }

  const source = await getSourceText({ supabase, entityType, entityId, excludeLang: targetLang });
  if (!source) return { status: "no_source" };

  const translatedFields = await translateFields({
    model: await input.resolveModel(),
    sourceLang: source.sourceLang,
    targetLang,
    entityType,
    fields: source.fields,
  });
  if (input.saveToDb) {
    await upsertTranslation({
      supabase,
      entityType,
      entityId,
      targetLang,
      fields: translatedFields,
    });
  }
  return { status: "translated", translatedFields };
}

export type BatchTranslationLine =
  | {
      entityId: string;
      status: "success";
      translatedFields: Record<string, string>;
      /** The target language was already complete: no AI call was made. */
      skipped?: boolean;
    }
  | { entityId: string; status: "error"; error: string };

const BATCH_ERRORS = {
  not_found: "Entity not found",
  no_source: "No source translation available",
} as const;

/** Translates and saves one entity of a batch, skipping complete translations; never throws. */
export async function translateBatchEntity(
  supabase: SupabaseClient,
  input: Omit<TranslateEntityInput, "saveToDb" | "resolveModel"> & { model: string }
): Promise<BatchTranslationLine> {
  const { entityId, entityType, targetLang, model } = input;
  try {
    if (await isTranslationComplete({ supabase, entityType, entityId, lang: targetLang })) {
      return { entityId, status: "success", translatedFields: {}, skipped: true };
    }
    const result = await translateEntity(supabase, {
      ...input,
      saveToDb: true,
      resolveModel: async () => model,
    });
    if (result.status !== "translated") {
      return { entityId, status: "error", error: BATCH_ERRORS[result.status] };
    }
    return { entityId, status: "success", translatedFields: result.translatedFields };
  } catch (error) {
    logger.error("Batch translation error for entity", { entityId, entityType, error });
    const message = error instanceof Error ? error.message : "Unknown error";
    return { entityId, status: "error", error: message };
  }
}
