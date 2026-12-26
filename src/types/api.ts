// Types pour les APIs et les erreurs Supabase

export interface SupabaseError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export interface GenreQueryParams {
  locale?: string;
}
