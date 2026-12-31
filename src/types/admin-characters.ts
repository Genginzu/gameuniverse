// Types pour l'administration des personnages

import type { UseFormReturn } from "react-hook-form";
import type { AdminCharacterFormData } from "@/lib/validations/admin-character-form";

export interface AdminCharacter {
  id: string;
  slug: string;
  name: string;
  role: string | null;
  mainImage: string | null;
  primaryGame: string;
  updatedAt: string;
}

/** Props communes à tous les onglets du formulaire personnage */
export interface CharacterFormTabProps {
  form: UseFormReturn<AdminCharacterFormData>;
  t: (key: string) => string;
}

export type CharacterTabId =
  | "general"
  | "images"
  | "translations"
  | "roles"
  | "games"
  | "relationships"
  | "screenshots"
  | "artwork"
  | "videos"
  | "gender"
  | "species"
  | "sync";

export interface CharacterTab {
  id: CharacterTabId;
  icon: React.ReactNode;
  labelKey: string;
}

/** Payload envoyé à l'API pour création/modification */
export interface CharacterPayload {
  character: {
    slug: string;
    main_image: string | null;
    background_image: string | null;
    background_color: string | null;
    gender_id: string | null;
    species_id: string | null;
  };
  translations: Array<{
    language_code: string;
    name: string;
    role: string | null;
    description: string | null;
    biography: string | null;
    weapons: string | null;
  }>;
  games: Array<{
    game_id: string;
    is_primary: boolean;
  }>;
  relationships: Array<{
    related_character_id: string;
    relationship_type: string;
    description: string | null;
  }>;
  media: Array<{
    type: "screenshot" | "artwork" | "video";
    url: string;
    thumbnail_url: string | null;
    title: string | null;
    description: string | null;
    alt_text: string | null;
    is_featured: boolean;
    display_order: number;
  }>;
  /** IDs des rôles assignés au personnage (table character_character_roles) */
  role_ids: string[];
}

/** Minimal game info shown in the character form (games tab, image search) */
export interface AvailableGame {
  id: string;
  title: string;
  slug: string;
  coverImage: string | null;
}

/** Minimal character info shown in the relationships tab */
export interface AvailableCharacter {
  id: string;
  name: string;
  slug: string;
  mainImage: string | null;
}

/** Minimal role info for the role selection */
export interface AvailableRole {
  id: string;
  slug: string;
  name: string;
}

/** Catégories de champs synchronisables depuis IGDB pour les personnages */
export type CharacterTrackableField =
  "translations" | "main_image" | "gender" | "species" | "games";

/** Entrée de suivi d'un champ modifié manuellement */
export interface CharacterFieldOverride {
  id: string;
  characterId: string;
  fieldName: CharacterTrackableField;
  overriddenBy: string | null;
  overriddenAt: string;
}

export const SUPPORTED_LANGUAGES = [
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "en", label: "English", flag: "🇬🇧" },
] as const;
