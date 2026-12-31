/** Admin CRUD of content descriptors (`/api/admin/age-classifications/[id]/descriptors`). */

import "server-only";

import { logger } from "@/lib/logger";
import type { DescriptorFormData } from "@/lib/validations/admin-descriptor-form";

import {
  type AgeClassificationClient as Client,
  type Failed,
  countRowsPerKey,
  failed,
  inList,
} from "./result";

const DESCRIPTOR_WITH_TRANSLATIONS =
  "id, rating_system_id, code, icon_url, content_descriptor_translations(content_descriptor_id, language_code, name, description)";

interface TranslationRow {
  content_descriptor_id: string;
  language_code: string;
  name: string;
  description: string | null;
}

interface DescriptorRow {
  id: string;
  rating_system_id: string | null;
  code: string;
  icon_url: string | null;
  content_descriptor_translations: TranslationRow[];
}

type DescriptorTranslations = DescriptorFormData["translations"];

const mapTranslations = (
  translations: Array<{ language_code: string; name: string; description?: string | null }>
) =>
  translations.map((t) => ({
    language_code: t.language_code,
    name: t.name,
    description: t.description || "",
  }));

const translationRows = (descriptorId: string, translations: DescriptorTranslations) =>
  translations.map((t) => ({
    content_descriptor_id: descriptorId,
    language_code: t.language_code,
    name: t.name,
    description: t.description || null,
  }));

function toAdminDescriptor(row: DescriptorRow, gameCount: number) {
  return {
    id: row.id,
    rating_system_id: row.rating_system_id,
    code: row.code,
    icon_url: row.icon_url,
    translations: mapTranslations(row.content_descriptor_translations || []),
    gameCount,
  };
}

export type AdminDescriptor = ReturnType<typeof toAdminDescriptor>;

/** game_rating_descriptors has a composite key and no `id` column. */
export async function countDescriptorGames(supabase: Client, descriptorId: string) {
  const { count, error } = await supabase
    .from("game_rating_descriptors")
    .select("content_descriptor_id", { count: "exact", head: true })
    .eq("content_descriptor_id", descriptorId);
  if (error) throw error;
  return count || 0;
}

function matchesSearch(descriptor: DescriptorRow, term: string) {
  if (descriptor.code.toLowerCase().includes(term)) return true;
  return descriptor.content_descriptor_translations.some((t) =>
    t.name.toLowerCase().includes(term)
  );
}

export async function listAdminDescriptors(
  supabase: Client,
  systemId: string,
  search: string
): Promise<{ status: "ok"; descriptors: AdminDescriptor[] } | Failed> {
  const { data, error } = await supabase
    .from("content_descriptors")
    .select(DESCRIPTOR_WITH_TRANSLATIONS)
    .eq("rating_system_id", systemId);
  if (error) {
    logger.error("Error fetching descriptors", { error });
    return failed("Failed to fetch descriptors");
  }

  const rows = (data || []) as unknown as DescriptorRow[];
  const term = search.trim().toLowerCase();
  const filtered = term ? rows.filter((d) => matchesSearch(d, term)) : rows;
  filtered.sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const gameCounts = await countRowsPerKey(
    supabase,
    "game_rating_descriptors",
    "content_descriptor_id",
    filtered.map((d) => d.id)
  );
  return {
    status: "ok",
    descriptors: filtered.map((d) => toAdminDescriptor(d, gameCounts[d.id] || 0)),
  };
}

async function descriptorCodeTaken(
  supabase: Client,
  systemId: string,
  code: string,
  exceptId?: string
) {
  let query = supabase
    .from("content_descriptors")
    .select("id")
    .eq("rating_system_id", systemId)
    .eq("code", code);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query.maybeSingle();
  return Boolean(data);
}

/** Creates the descriptor, then its translations; the descriptor is removed if they fail. */
export async function createAdminDescriptor(
  supabase: Client,
  systemId: string,
  form: DescriptorFormData
): Promise<{ status: "ok"; descriptor: AdminDescriptor } | { status: "conflict" } | Failed> {
  if (await descriptorCodeTaken(supabase, systemId, form.code)) return { status: "conflict" };

  const { data: descriptor, error: createError } = await supabase
    .from("content_descriptors")
    .insert({ rating_system_id: systemId, code: form.code, icon_url: form.icon_url || null })
    .select("id, rating_system_id, code, icon_url")
    .single();
  if (createError || !descriptor) {
    logger.error("Error creating descriptor", { error: createError });
    return failed("Failed to create descriptor");
  }

  const { error: translationError } = await supabase
    .from("content_descriptor_translations")
    .insert(translationRows(descriptor.id, form.translations));
  if (translationError) {
    logger.error("Error creating descriptor translations", { error: translationError });
    await supabase.from("content_descriptors").delete().eq("id", descriptor.id);
    return failed("Failed to create descriptor translations");
  }

  return {
    status: "ok",
    descriptor: {
      id: descriptor.id,
      rating_system_id: descriptor.rating_system_id,
      code: descriptor.code,
      icon_url: descriptor.icon_url,
      translations: mapTranslations(form.translations),
      gameCount: 0,
    },
  };
}

/** The descriptor, or null when it does not exist or belongs to another system. */
export async function getAdminDescriptor(supabase: Client, systemId: string, descriptorId: string) {
  const { data, error } = await supabase
    .from("content_descriptors")
    .select(DESCRIPTOR_WITH_TRANSLATIONS)
    .eq("id", descriptorId)
    .eq("rating_system_id", systemId)
    .maybeSingle();
  if (error || !data) return null;
  const gameCount = await countDescriptorGames(supabase, descriptorId);
  return toAdminDescriptor(data as unknown as DescriptorRow, gameCount);
}

async function findDescriptor(supabase: Client, systemId: string, descriptorId: string) {
  const { data, error } = await supabase
    .from("content_descriptors")
    .select("id, rating_system_id")
    .eq("id", descriptorId)
    .eq("rating_system_id", systemId)
    .maybeSingle();
  return error || !data ? null : data;
}

export async function descriptorExists(supabase: Client, systemId: string, descriptorId: string) {
  return (await findDescriptor(supabase, systemId, descriptorId)) !== null;
}

/**
 * Upserts the submitted translations, then removes the other languages. A
 * failed upsert leaves the existing translations untouched.
 */
async function replaceTranslations(
  supabase: Client,
  descriptorId: string,
  translations: DescriptorTranslations
): Promise<Failed | null> {
  const { error: upsertError } = await supabase
    .from("content_descriptor_translations")
    .upsert(translationRows(descriptorId, translations), {
      onConflict: "content_descriptor_id,language_code",
    });
  if (upsertError) {
    logger.error("Error upserting descriptor translations", { error: upsertError });
    return failed("Failed to update descriptor translations");
  }

  const { error: deleteError } = await supabase
    .from("content_descriptor_translations")
    .delete()
    .eq("content_descriptor_id", descriptorId)
    .not("language_code", "in", inList(translations.map((t) => t.language_code)));
  if (deleteError) {
    logger.error("Error deleting stale descriptor translations", { error: deleteError });
    return failed("Failed to update descriptor translations");
  }
  return null;
}

/** Updates the descriptor fields, then replaces its translations. */
export async function updateAdminDescriptor(
  supabase: Client,
  systemId: string,
  descriptorId: string,
  form: DescriptorFormData
): Promise<
  | { status: "ok"; descriptor: AdminDescriptor }
  | { status: "not_found" }
  | { status: "conflict" }
  | Failed
> {
  const existing = await findDescriptor(supabase, systemId, descriptorId);
  if (!existing) return { status: "not_found" };
  if (await descriptorCodeTaken(supabase, systemId, form.code, descriptorId)) {
    return { status: "conflict" };
  }

  const iconUrl = form.icon_url || null;
  const { error: updateError } = await supabase
    .from("content_descriptors")
    .update({ code: form.code, icon_url: iconUrl })
    .eq("id", descriptorId);
  if (updateError) {
    logger.error("Error updating descriptor", { error: updateError });
    return failed("Failed to update descriptor");
  }

  const translationFailure = await replaceTranslations(supabase, descriptorId, form.translations);
  if (translationFailure) return translationFailure;

  const gameCount = await countDescriptorGames(supabase, descriptorId);
  return {
    status: "ok",
    descriptor: {
      id: descriptorId,
      rating_system_id: existing.rating_system_id,
      code: form.code,
      icon_url: iconUrl,
      translations: mapTranslations(form.translations),
      gameCount,
    },
  };
}

/** Translations are deleted by cascade. */
export async function deleteAdminDescriptor(
  supabase: Client,
  descriptorId: string
): Promise<Failed | null> {
  const { error } = await supabase.from("content_descriptors").delete().eq("id", descriptorId);
  if (!error) return null;
  logger.error("Error deleting descriptor", { error });
  return failed("Failed to delete descriptor");
}
