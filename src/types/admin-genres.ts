// Types pour l'administration des genres

export interface GenreTranslation {
  language_code: string;
  name: string;
  description: string;
}

export interface AdminGenre {
  id: string;
  slug: string;
  gameCount: number;
  translations: GenreTranslation[];
}
