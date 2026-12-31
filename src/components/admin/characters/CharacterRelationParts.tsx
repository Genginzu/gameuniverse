"use client";

import { AppImage } from "@/components/ui/app-image";
import { useState } from "react";
import { useLocale } from "next-intl";
import { Input } from "@/components/ui/input";
import { useAdminPickerSearch } from "@/hooks/useAdminPickerSearch";
import { RELATIONSHIP_TYPES } from "@/lib/validations/admin-character-form";
import type { AvailableCharacter } from "@/types/admin-characters";
import { Icon } from "@iconify/react";
import { CharacterFormSearchPicker } from "./CharacterFormSearchPicker";

const PICKER_RESULTS = 20;

/** Row for an existing relation */
export function RelationRow({
  characterName,
  characterImage,
  relationshipType,
  description,
  onChangeType,
  onChangeDescription,
  onRemove,
  t,
}: {
  characterName: string;
  characterImage: string | null;
  relationshipType: string;
  description: string;
  onChangeType: (type: string) => void;
  onChangeDescription: (desc: string) => void;
  onRemove: () => void;
  t: (key: string) => string;
}) {
  return (
    <div className="border-primary/20 bg-primary/5 dark:bg-primary/10 rounded-xl border px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {characterImage && (
            <AppImage
              src={characterImage}
              alt={characterName}
              width={40}
              height={40}
              className="h-10 w-10 rounded-full border border-gray-200 object-cover dark:border-gray-700"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
          )}
          <span className="text-sm font-semibold text-gray-900 dark:text-white">
            {characterName}
          </span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="rounded-md p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
          aria-label={`Remove ${characterName}`}
        >
          <Icon icon="fa:times" className="h-3 w-3" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("relationType") ?? "Type de relation"}
          </label>
          <select
            value={relationshipType}
            onChange={(e) => onChangeType(e.target.value)}
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white"
          >
            {RELATIONSHIP_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`relationTypes.${type}`) ?? type}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            {t("relationDescription") ?? "Description"}
          </label>
          <Input
            value={description}
            onChange={(e) => onChangeDescription(e.target.value)}
            placeholder={t("relationDescriptionPlaceholder") ?? "Description de la relation..."}
            className="text-sm"
          />
        </div>
      </div>
    </div>
  );
}

interface CharacterListResponse {
  characters?: AvailableCharacter[];
}

/** Picker searching every character server-side, from the global search threshold */
export function CharacterSearchPicker({
  excludeIds,
  onSelect,
  onClose,
  t,
}: {
  excludeIds: string[];
  onSelect: (character: AvailableCharacter) => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const search = useAdminPickerSearch<CharacterListResponse, AvailableCharacter>(
    query,
    (q) =>
      `/api/admin/characters?locale=${locale}&limit=${PICKER_RESULTS}&sort_by=name&sort_order=asc` +
      `&search=${encodeURIComponent(q)}`,
    (response) =>
      (response.characters ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        mainImage: c.mainImage ?? null,
      }))
  );
  const characters = search.results.filter((c) => !excludeIds.includes(c.id));

  return (
    <CharacterFormSearchPicker
      title={t("addRelation")}
      placeholder={t("searchCharacterPlaceholder")}
      listLabel={t("selectCharacter")}
      emptyLabel={t("noCharacterFound")}
      query={query}
      onQueryChange={setQuery}
      tooShort={search.tooShort}
      searching={search.searching}
      items={characters.map((c) => ({ id: c.id, label: c.name, image: c.mainImage }))}
      imageClassName="h-8 w-8 rounded-full"
      onSelect={(id) => {
        const character = characters.find((c) => c.id === id);
        if (character) onSelect(character);
      }}
      onClose={onClose}
      t={t}
    />
  );
}