# Gestion Admin des Succès

## Description

Interface d'administration CRUD complète pour le catalogue de succès
(`achievement_catalog`), avec un gestionnaire d'attribution/retrait manuel de
succès pour les joueurs. Suit les patterns existants (genres, companies,
languages) : API routes protégées par `defineRoute({ auth: "admin" })`,
validation Zod, hooks de data fetching, composants table/form/dialog, i18n
FR/EN.

### Fonctionnalités

- **CRUD catalogue** : liste paginée avec recherche et tri, création, édition et
  suppression de succès avec vérification d'usage
- **Tri stable** : le catalogue (quelques dizaines de lignes) est trié côté
  serveur en JS (`sortAdminAchievements`, `src/lib/utils/achievementSort.ts`).
  Paliers dans l'ordre bronze → argent → or, catégories dans l'ordre du
  formulaire, noms dans la langue de l'interface. Les égalités retombent sur
  catégorie, `sort_order` puis clé : aucune ligne ne se répète d'une page à
  l'autre
- **Recherche localisée** : la liste envoie la locale, la recherche et le tri
  par nom portent sur `name_fr` ou `name_en` selon la langue affichée
- **Validation Zod** : clé technique (`^[a-z][a-z0-9_]*$`, 50 caractères max,
  comme la colonne `VARCHAR(50)`), seuils et XP entiers positifs, champs
  bilingues obligatoires. Les messages d'erreur sont des clés traduites
  (`adminAchievements.form.validation`)
- **Icône** : sélecteur `IconPicker` (identifiants Iconify). Les noms Lucide des
  succès seedés (`BookOpen`) sont convertis à l'ouverture du formulaire
- **Suppression forcée** : retire le succès de tous les joueurs et leur reprend
  l'XP gagnée (clampée à 0, niveau recalculé), puis supprime l'entrée
- **Player Achievement Manager** : recherche de joueur, visualisation des succès
  débloqués/verrouillés, attribution et retrait manuels avec recalcul XP/niveau
- **Protection admin** : toutes les routes protégées par
  `defineRoute({ auth: "admin" })`
- **Internationalisation** : namespace `adminAchievements` FR/EN

## Accès

### Navigation

- **Sidebar admin** → catégorie **Joueurs** → lien **Succès** (icône trophée)
- **Catalogue** : `/{locale}/admin/achievements`
- **Création** : `/{locale}/admin/achievements/new`
- **Édition** : `/{locale}/admin/achievements/{id}/edit`
- **Player Manager** : `/{locale}/admin/achievements/players`

### Endpoints API

| Méthode | Route                                    | Description                              |
| ------- | ---------------------------------------- | ---------------------------------------- |
| GET     | `/api/admin/achievements`                | Liste paginée avec recherche et tri      |
| POST    | `/api/admin/achievements`                | Création d'un succès                     |
| GET     | `/api/admin/achievements/{id}`           | Détail d'un succès                       |
| PUT     | `/api/admin/achievements/{id}`           | Modification d'un succès                 |
| DELETE  | `/api/admin/achievements/{id}`           | Suppression (support `?force=true`)      |
| GET     | `/api/admin/achievements/{id}/usage`     | Nombre de joueurs ayant ce succès        |
| GET     | `/api/admin/achievements/players/search` | Recherche de joueur par username ou UUID |
| GET     | `/api/admin/achievements/players`        | Succès d'un joueur (query `userId`)      |
| POST    | `/api/admin/achievements/players`        | Attribution d'un succès + ajout XP       |
| DELETE  | `/api/admin/achievements/players`        | Retrait d'un succès + soustraction XP    |

## Prérequis

### Permissions

Accès réservé aux utilisateurs avec le rôle **admin** (vérifié par
`defineRoute({ auth: "admin" })` sur chaque route).

### Client Supabase

`achievement_catalog` n'a qu'une policy RLS de lecture publique : les routes du
catalogue utilisent le client service role (`getSupabaseAdmin()`) après le
contrôle admin de `defineRoute`. Avec le client de session, la création et la
modification échouaient et la suppression ne supprimait rien.

### Tables existantes

Les tables utilisées sont :

| Table                 | Rôle                              |
| --------------------- | --------------------------------- |
| `achievement_catalog` | Catalogue des succès (CRUD)       |
| `player_achievements` | Succès débloqués par joueur       |
| `player_xp`           | XP total et niveau par joueur     |
| `profiles`            | Recherche de joueurs par username |

La migration `20270102000001_admin_player_achievement_integrity.sql` ajoute
(objets server-only, aucun grant client) :

- `player_achievements.xp_awarded` : XP accordé au déblocage, retiré tel quel au
  retrait même si le catalogue a changé depuis.
- `player_achievement_revocations` : retraits faits par un admin. L'
  `AchievementEngine` ne redébloque jamais automatiquement un succès retiré ;
  une nouvelle attribution admin efface la ligne.
- RPC `add_player_xp(p_user_id, p_delta)` : ajout/retrait d'XP atomique (verrou
  de ligne, clampé à 0), utilisé par l'engine et l'admin via
  `src/lib/services/playerXpService.ts`.

### Traductions

Clés i18n sous le namespace `adminAchievements` dans `src/messages/fr.json` et
`src/messages/en.json`.

## Utilisation

### Gestion du catalogue

1. Accéder à la liste via la sidebar admin → Succès
2. Rechercher par clé ou nom, trier par colonne
3. Créer un succès : remplir tous les champs (clé, catégorie, palier, seuil, XP,
   icône, noms et descriptions FR/EN, ordre d'affichage)
4. Modifier un succès existant via le bouton d'édition
5. Supprimer un succès : confirmation requise, mode force si des joueurs l'ont
   débloqué (le succès et son XP leur sont retirés)

### Attribution/retrait de succès

1. Accéder au Player Manager via la sidebar ou `/admin/achievements/players`
2. Rechercher un joueur par username ou UUID
3. Visualiser ses succès : débloqués (avec date) et verrouillés (grisés)
4. Attribuer un succès verrouillé : confirmation avec XP ajouté, recalcul du
   niveau via `computeLevel()`. Si l'écriture d'XP échoue, l'attribution est
   annulée
5. Retirer un succès débloqué : confirmation avec XP retiré (clampé à 0),
   recalcul du niveau. Le retrait est durable : le succès ne se redébloque plus
   automatiquement pour ce joueur
6. Le gestionnaire charge tout le catalogue (jusqu'à 100 succès, plafond de la
   route liste) ; les erreurs de chargement s'affichent avec un bouton Réessayer

## Architecture

### API Routes (`src/app/api/admin/achievements/`)

| Fichier                   | Rôle                               |
| ------------------------- | ---------------------------------- |
| `route.ts`                | GET liste paginée, POST création   |
| `[id]/route.ts`           | GET/PUT/DELETE par UUID            |
| `[id]/usage/route.ts`     | GET nombre de joueurs              |
| `players/route.ts`        | GET/POST/DELETE attribution joueur |
| `players/search/route.ts` | GET recherche joueur               |

### Composants UI (`src/components/admin/achievements/`)

| Fichier                          | Rôle                                              |
| -------------------------------- | ------------------------------------------------- |
| `AchievementsTable.tsx`          | Tableau paginé avec recherche et tri              |
| `AchievementForm.tsx`            | Orchestrateur du formulaire                       |
| `AchievementFormFields.tsx`      | Clé, icône, catégorie, palier                     |
| `AchievementFormSections.tsx`    | Champs numériques et traductions                  |
| `AchievementFieldMessage.tsx`    | Message d'erreur traduit d'un champ               |
| `PlayerAchievementManager.tsx`   | Orchestrateur du gestionnaire joueur              |
| `SelectedPlayerAchievements.tsx` | Succès du joueur choisi, dialogs, toasts, erreurs |
| `PlayerAchievementList.tsx`      | Liste succès débloqués/verrouillés                |
| `PlayerSearchResults.tsx`        | Résultats de recherche joueur                     |
| `AssignAchievementDialog.tsx`    | Dialog de confirmation d'attribution              |
| `RevokeAchievementDialog.tsx`    | Dialog de confirmation de retrait                 |

La liste utilise `useAdminResource(achievementsResource)` et
`useAdminDeleteFlow` (`src/lib/admin-resource/resources/achievements.ts`), avec
le dialog partagé `AdminDeleteDialog`.

### Services (`src/lib/services/admin-achievements/`)

| Fichier                 | Rôle                                                |
| ----------------------- | --------------------------------------------------- |
| `achievementCatalog.ts` | CRUD du catalogue, comptage d'usage                 |
| `achievementRemoval.ts` | Retrait d'un succès à tous ses joueurs + reprise XP |
| `playerAchievements.ts` | Attribution/retrait durable pour un joueur          |

`src/lib/services/playerXpService.ts` applique les deltas d'XP via la RPC
`add_player_xp` (engine et attribution/retrait joueur).

### Hooks (`src/hooks/`)

| Fichier                          | Rôle                                         |
| -------------------------------- | -------------------------------------------- |
| `useAdminPlayerSearch.ts`        | Recherche joueur debouncée (SWR)             |
| `usePlayerAchievementManager.ts` | Succès du joueur (SWR), attribution, retrait |

### Autres fichiers

| Fichier                                         | Rôle                            |
| ----------------------------------------------- | ------------------------------- |
| `src/types/admin-achievements.ts`               | Types TypeScript admin          |
| `src/types/achievement.ts`                      | Catégories et paliers (ordre)   |
| `src/lib/validations/admin-achievement-form.ts` | Schémas Zod, clés de validation |
| `src/lib/utils/achievementSort.ts`              | Tri du catalogue admin          |
| `src/lib/utils/achievementFormDefaults.ts`      | Valeurs initiales du formulaire |
| `src/hooks/usePlayerAchievementManager.ts`      | Recherche joueur, attribution   |

## Tests

```bash
bun run test src/app/api/admin/achievements/__tests__/
bun run test src/lib/validations/__tests__/admin-achievement-form
bun run test src/lib/utils/__tests__/achievement
bun run test src/lib/services/__tests__/achievementRemoval
bun run test src/components/admin/achievements/__tests__/
```
