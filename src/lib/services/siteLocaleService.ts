/** Describes the site interface locales (next-intl routing + message files) for the admin. */

import "server-only";

import { routing } from "@/i18n/routing";
import { countMessageKeys, type MessageTree } from "@/lib/utils/countMessageKeys";
import type { SiteLocale } from "@/types/admin-languages";

function displayName(code: string, inLocale: string): string {
  const name = new Intl.DisplayNames([inLocale], { type: "language" }).of(code) ?? code;
  return name.charAt(0).toLocaleUpperCase(inLocale) + name.slice(1);
}

async function loadMessages(code: string): Promise<MessageTree> {
  return (await import(`../../messages/${code}.json`)).default;
}

export async function listSiteLocales(): Promise<SiteLocale[]> {
  return Promise.all(
    routing.locales.map(async (code) => ({
      code,
      name: displayName(code, "en"),
      nativeName: displayName(code, code),
      isDefault: code === routing.defaultLocale,
      translationKeyCount: countMessageKeys(await loadMessages(code)),
    }))
  );
}
