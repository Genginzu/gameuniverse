import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";

// Supabase nested select result type (Supabase infers `never` for deeply nested joins)
interface CharacterDetailRow {
  id: string;
  slug: string;
  igdb_id: number | null;
  main_image: string | null;
  background_image: string | null;
  background_color: string | null;
  gender_id: string | null;
  species_id: string | null;
  created_at: string;
  updated_at: string;
  character_translations: Array<{
    language_code: string;
    name: string;
    role: string | null;
    description: string | null;
    biography: string | null;
    weapons: string | null;
  }>;
  character_games: Array<{
    game_id: string;
    is_primary: boolean;
    games: {
      id: string;
      slug: string;
      game_translations: Array<{ title: string; language_code: string }>;
    };
  }>;
  character_media: Array<{
    type: string;
    url: string;
    thumbnail_url: string | null;
    title: string | null;
    description: string | null;
    alt_text: string | null;
    is_featured: boolean;
    display_order: number;
  }>;
  character_relationships: Array<{
    related_character_id: string;
    relationship_type: string;
    description: string | null;
  }>;
  character_character_roles: Array<{
    role_id: string;
  }>;
}

const CHARACTER_DETAIL_SELECT = `
        id,
        slug,
        igdb_id,
        main_image,
        background_image,
        background_color,
        gender_id,
        species_id,
        created_at,
        updated_at,
        character_translations(
          language_code,
          name,
          role,
          description,
          biography,
          weapons
        ),
        character_games(
          game_id,
          is_primary,
          games(
            id,
            slug,
            game_translations(title, language_code)
          )
        ),
        character_media(
          type,
          url,
          thumbnail_url,
          title,
          description,
          alt_text,
          is_featured,
          display_order
        ),
        character_relationships!character_relationships_character_id_fkey(
          related_character_id,
          relationship_type,
          description
        ),
        character_character_roles(
          role_id
        )
      `;

export type AdminCharacterDetail = ReturnType<typeof toAdminCharacterDetail>;

export type CharacterDetailResult =
  | { status: "ok"; character: AdminCharacterDetail }
  | { status: "not_found" }
  | { status: "error" };

function toAdminCharacterDetail(character: CharacterDetailRow) {
  return {
    id: character.id,
    slug: character.slug,
    igdb_id: character.igdb_id ?? null,
    main_image: character.main_image,
    background_image: character.background_image,
    background_color: character.background_color,
    gender_id: character.gender_id ?? null,
    species_id: character.species_id ?? null,
    created_at: character.created_at,
    updated_at: character.updated_at,
    translations: character.character_translations || [],
    games: character.character_games || [],
    relationships: character.character_relationships || [],
    media: character.character_media || [],
    role_ids: (character.character_character_roles || []).map((r) => r.role_id),
  };
}

/** Full character details for the admin edit form. */
export async function getAdminCharacterDetail(characterId: string): Promise<CharacterDetailResult> {
  const supabase = await createRouteHandlerClient();

  // Character tables are not yet in generated Supabase types (database.types.ts)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  const { data, error } = await db
    .from("characters")
    .select(CHARACTER_DETAIL_SELECT)
    .eq("id", characterId)
    .single();

  const character = data as CharacterDetailRow | null;

  if (error) {
    if (error.code === "PGRST116") return { status: "not_found" };

    logger.error("Error fetching character details", { error });
    return { status: "error" };
  }

  if (!character) return { status: "not_found" };

  return { status: "ok", character: toAdminCharacterDetail(character) };
}
