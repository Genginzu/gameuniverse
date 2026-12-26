import { revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";
import { logger } from "@/lib/logger";

/**
 * Marks the ISR pages `/{locale}/{section}/{slug}` stale in every locale, so
 * an edit shows up on the next visit instead of after the hourly
 * revalidation. Only the listed slugs are invalidated: a broader path would
 * rewrite every page of the section and cost ISR writes for nothing.
 */
function revalidateLocalizedPages(section: string, slugs: readonly (string | null | undefined)[]) {
  for (const slug of new Set(slugs)) {
    if (!slug) continue;
    for (const locale of routing.locales) {
      try {
        revalidatePath(`/${locale}/${section}/${slug}`);
      } catch (error) {
        logger.warn("Failed to revalidate page", { section, slug, locale, error });
      }
    }
  }
}

export function revalidateGamePages(slugs: readonly (string | null | undefined)[]): void {
  revalidateLocalizedPages("games", slugs);
}

export function revalidateCharacterPages(slugs: readonly (string | null | undefined)[]): void {
  revalidateLocalizedPages("characters", slugs);
}
