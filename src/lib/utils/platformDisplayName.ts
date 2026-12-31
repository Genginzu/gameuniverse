import { pickTranslationWithName } from "@/lib/utils/pickTranslation";
import type { AdminPlatform } from "@/types/admin-platforms";

/** Name shown for a platform: locale, then English, then any named translation, then the slug. */
export function getPlatformDisplayName(
  platform: Pick<AdminPlatform, "slug" | "translations">,
  locale: string
): string {
  return pickTranslationWithName(platform.translations, locale)?.name?.trim() || platform.slug;
}

/** Image icons are stored as URLs; IconPicker values are Iconify names (`prefix:name`). */
export function isPlatformIconImage(icon: string): boolean {
  return /^(https?:\/\/|\/)/.test(icon);
}
