import { revalidatePath } from "next/cache";
import { routing } from "@/i18n/routing";
import { logger } from "@/lib/logger";

/**
 * Marks the ISR detail page of each game stale in every locale, so an edit
 * shows up on the next visit instead of after the hourly revalidation.
 * Only the listed slugs are invalidated: a broader path would rewrite every
 * game page and cost ISR writes for nothing.
 */
export function revalidateGamePages(slugs: readonly string[]): void {
  for (const slug of slugs) {
    for (const locale of routing.locales) {
      try {
        revalidatePath(`/${locale}/games/${slug}`);
      } catch (error) {
        logger.warn("Failed to revalidate game page", { slug, locale, error });
      }
    }
  }
}
