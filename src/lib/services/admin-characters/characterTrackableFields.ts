import type { CharacterTrackableField } from "@/types/admin-characters";

/** Character fields an admin can sync from IGDB. Client-safe: no IGDB client here. */
export const CHARACTER_TRACKABLE_FIELDS: CharacterTrackableField[] = [
  "translations",
  "main_image",
  "gender",
  "species",
  "games",
];
