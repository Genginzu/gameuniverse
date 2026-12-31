import { defineAdminResource } from "@/lib/admin-resource/defineAdminResource";
import type { AdminResourceConfig } from "@/types/admin-resource";
import type { AdminGenderListItem } from "@/types/admin-genders";

const gendersConfig: AdminResourceConfig<AdminGenderListItem> = {
  path: "/api/admin/genders",
  listKey: "genders",
  keyOf: (gender) => gender.id,
  mapRow: (raw) => ({
    id: raw.id as string,
    slug: raw.slug as string,
    characterCount: (raw.characterCount as number) ?? 0,
    translations: (raw.translations as AdminGenderListItem["translations"]) ?? [],
  }),
  defaultSort: { field: "slug", order: "asc" },
  localized: true,
  usage: true,
};

export const gendersResource = defineAdminResource<AdminGenderListItem>(gendersConfig);

/** Every gender in one page, for the character form picker (it has no pagination). */
export const genderOptionsResource = defineAdminResource<AdminGenderListItem>({
  ...gendersConfig,
  pageSize: 100,
});
