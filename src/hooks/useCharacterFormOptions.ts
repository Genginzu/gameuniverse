"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchCharacterRoles,
  fetchCharacterSummaries,
  fetchGameSummaries,
  withItem,
} from "@/lib/utils/character-form-options";
import type { AdminCharacterFormData } from "@/lib/validations/admin-character-form";
import type { AvailableCharacter, AvailableGame, AvailableRole } from "@/types/admin-characters";

/**
 * Reference data of the character form: every role, plus the games and characters
 * already linked (pickers search the rest server-side and remember what is picked).
 */
export function useCharacterFormOptions(locale: string, initialData?: AdminCharacterFormData) {
  const [knownGames, setKnownGames] = useState<AvailableGame[]>([]);
  const [knownCharacters, setKnownCharacters] = useState<AvailableCharacter[]>([]);
  const [availableRoles, setAvailableRoles] = useState<AvailableRole[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  useEffect(() => {
    let mounted = true;
    const gameIds = (initialData?.games ?? []).map((g) => g.game_id);
    const characterIds = (initialData?.relationships ?? []).map((r) => r.related_character_id);

    Promise.all([
      fetchCharacterRoles(locale),
      fetchGameSummaries(gameIds, locale),
      fetchCharacterSummaries(characterIds, locale),
    ])
      .then(([roles, games, characters]) => {
        if (!mounted) return;
        setAvailableRoles(roles);
        setKnownGames(games);
        setKnownCharacters(characters);
      })
      .finally(() => {
        if (mounted) setLoadingOptions(false);
      });

    return () => {
      mounted = false;
    };
    // initialData is fixed for the form's lifetime: options load once per locale.
  }, [locale]);

  const rememberGame = useCallback(
    (game: AvailableGame) => setKnownGames((games) => withItem(games, game)),
    []
  );
  const rememberCharacter = useCallback(
    (character: AvailableCharacter) => setKnownCharacters((chars) => withItem(chars, character)),
    []
  );

  return {
    knownGames,
    knownCharacters,
    availableRoles,
    loadingOptions,
    rememberGame,
    rememberCharacter,
  };
}
