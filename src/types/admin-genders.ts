export interface AdminGenderListItem {
  id: string;
  slug: string;
  characterCount: number;
  translations: { language_code: string; name: string }[];
}
