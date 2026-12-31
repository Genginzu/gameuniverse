// Types pour l'administration des langues

export interface SupportedLanguage {
  code: string;
  name: string;
  native_name: string | null;
}

/** A site interface locale (next-intl), as shown in the admin languages page. */
export interface SiteLocale {
  code: string;
  name: string;
  nativeName: string;
  isDefault: boolean;
  translationKeyCount: number;
}
