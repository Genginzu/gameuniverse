# IGDB Field Tracking

## Description

Système de suivi des modifications manuelles des champs de jeux après import
IGDB. Lorsqu'un administrateur modifie un champ d'un jeu importé depuis IGDB,
cette modification est enregistrée dans la table `game_field_overrides`. Lors
d'une synchronisation ou d'un nouvel import IGDB, les champs modifiés
manuellement sont protégés et ne sont pas écrasés.

La fonctionnalité inclut :

- Détection automatique des champs modifiés lors de la sauvegarde admin
- Protection des champs modifiés manuellement lors des imports IGDB
- Onglet « Synchronisation IGDB » dans le formulaire d'édition admin
- Indicateur visuel IGDB à côté des champs non modifiés manuellement
- Synchronisation individuelle ou globale depuis IGDB

## Accès

### Onglet Synchronisation

1. Se connecter en tant qu'administrateur
2. Naviguer vers **Admin > Jeux > Éditer un jeu**
3. L'onglet **Sync** apparaît dans le formulaire d'édition (uniquement pour les
   jeux ayant un `igdb_id`)

### Indicateurs IGDB

Les indicateurs IGDB (petits badges) apparaissent automatiquement à côté des
labels de champs dans tous les onglets du formulaire d'édition, pour les jeux
liés à IGDB. Un champ avec l'indicateur contient encore la donnée originale
d'IGDB (non modifiée manuellement).

### API

- `GET /api/admin/games/:id/overrides` — Liste des champs modifiés manuellement
- `POST /api/admin/games/:id/sync` — Synchroniser un champ
  (`{ field: "genres" }`) ou tous les champs (`{}`)

## Prérequis

- Rôle administrateur (les routes API et la table RLS sont protégées)
- Le jeu doit avoir un `igdb_id` pour que la synchronisation et les indicateurs
  fonctionnent
- La migration `supabase/migrations/20240216000001_game_field_overrides.sql`
  doit être appliquée

## Utilisation

### Édition d'un jeu

Quand un administrateur sauvegarde un jeu via le formulaire d'édition, le
système compare automatiquement les valeurs soumises avec les valeurs actuelles
en base. Les champs modifiés sont enregistrés dans `game_field_overrides`.

### Onglet Sync

- Chaque champ affiche son état : **synced IGDB** (vert) ou **modifié
  manuellement** (orange)
- Cliquer sur **Sync** à côté d'un champ pour récupérer la valeur IGDB et
  supprimer l'override
- Cliquer sur **Sync tout** pour synchroniser tous les champs depuis IGDB

### Champs suivis

Les catégories de champs synchronisables (liste complète dans
`src/lib/services/igdb-fields/registry.ts`) :

| Catégorie             | Description                                |
| --------------------- | ------------------------------------------ |
| `translations`        | Titre et description (toutes langues)      |
| `cover_image`         | Image de couverture                        |
| `background_image`    | Image de fond                              |
| `release_date`        | Date de sortie                             |
| `metascore`           | Note agrégée                               |
| `genres`              | Genres liés                                |
| `companies`           | Développeurs et éditeurs                   |
| `screenshots`         | Captures d'écran                           |
| `artworks`            | Artworks                                   |
| `age_ratings`         | Classifications d'âge                      |
| `versions`            | Éditions du jeu                            |
| `languages`           | Langues supportées                         |
| `playtime`            | Temps de jeu                               |
| `themes`              | Thèmes IGDB                                |
| `game_modes`          | Modes de jeu                               |
| `player_perspectives` | Perspectives                               |
| `multiplayer_modes`   | Modes multijoueur (par plateforme)         |
| `franchises`          | Franchises et collections IGDB (séries)    |
| `keywords`            | Mots-clés (recherche)                      |
| `game_engines`        | Moteurs de jeu                             |
| `websites`            | Liens officiels                            |
| `igdb_rating`         | `total_rating` + `total_rating_count` IGDB |

Les champs de métadonnées sont décrits dans
[game-metadata.md](../features/games/game-metadata.md).

### Règle commune : IGDB vide n'efface rien

Tous les chemins d'écriture IGDB (synchro admin par champ, resynchro complète,
import, webhook, import en masse) suivent la même règle : quand IGDB ne renvoie
rien pour un champ (liste vide, valeur nulle, appel en échec), la donnée locale
est conservée.

- Les listes (genres, plateformes, captures, vidéos, classifications d'âge,
  versions, DLC, langues, jeux similaires) sont lues auprès d'IGDB **avant**
  toute suppression ; elles ne sont remplacées que si IGDB renvoie des données.
- `set_games_metadata` (migration `20261228000008`) garde thèmes, mots-clés,
  sites, modes multijoueur et note IGDB quand la liste reçue est vide, mais
  horodate quand même `igdb_*_synced_at`.
- La resynchro complète ne touche ni au metascore (Metacritic), ni aux couleurs
  (recalculées depuis la cover), ni à `is_adult` (recalculé depuis les thèmes).
- Seul l'admin peut vider un champ, depuis le formulaire d'édition.

### Import en masse admin (`/admin/bulk-import/[champ]`)

- Les listes, les compteurs et le mode « Tout » (RPC
  `list_games_missing_field_after`) excluent les mêmes jeux : champ surchargé
  par un admin (`game_field_overrides`) ou déjà tenté sans résultat
  (`game_bulk_import_attempts`, migration `20261228000009`).
- Quand la source n'a pas de valeur (jeu absent d'IGDB, pas de cover, pas de
  temps de jeu, pas de score Metacritic…), aucune valeur factice n'est écrite :
  le jeu reçoit une ligne `game_bulk_import_attempts` et sort de la liste.
- Un jeu ignoré à cause d'un override n'est jamais modifié.
- Metascore : un Metacritic injoignable (403, 429, réseau) compte comme un échec
  et le jeu reste dans la liste, pour être retenté.
- Pour retenter un jeu déjà tenté, supprimer sa ligne dans
  `game_bulk_import_attempts`.

### Import en masse des personnages (`/admin/bulk-import-characters/image`)

- Seule l'image (`main_image`, mug shot IGDB `cover_big`) est importable : IGDB
  n'a pas d'image de fond pour les personnages, le champ « Fond » a été retiré.
- Listes, compteurs et mode « Tout » passent par les RPC
  `count_characters_missing_image`, `list_characters_missing_image` et
  `list_characters_missing_image_after` (migration `20270101000001`, service role).
  Elles excluent les personnages surchargés (`character_field_overrides`) ou déjà
  tentés sans résultat (`character_bulk_import_attempts`).
- Sans mug shot IGDB, aucune valeur factice n'est écrite : le personnage reçoit
  une ligne `character_bulk_import_attempts` et sort de la liste.
- Une réponse IGDB en erreur ou une écriture refusée compte comme un échec : le
  personnage reste dans la liste pour être retenté.
- L'image n'est écrite que si `main_image` est encore vide.
- Pour retenter un personnage, supprimer sa ligne dans
  `character_bulk_import_attempts`.

### Import IGDB

Le script d'import (`scripts/igdb-import/`) consulte `game_field_overrides`
avant de mettre à jour un jeu existant. Les champs avec un override sont ignorés
et conservent leur valeur actuelle.

## Extensibilité

Pour ajouter un nouveau champ au système de tracking, voir le fichier steering
`.kiro/steering/igdb-field-tracking.md` qui documente la procédure (4 fichiers à
modifier).
