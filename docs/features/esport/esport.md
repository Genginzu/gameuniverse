# Esport — Fonctionnalités

## Description

Module esport complet intégrant les données PandaScore pour afficher les
tournois professionnels, résultats, équipes, joueurs pro et streams en direct.
Inclut également un système de rangs compétitifs via les APIs des jeux (Riot,
Blizzard, Faceit).

## Pages

| Route                  | Description                                     |
| ---------------------- | ----------------------------------------------- |
| `/esport/calendar`     | Calendrier des tournois (upcoming + running)    |
| `/esport/results`      | Résultats récents des matchs terminés           |
| `/esport/teams`        | Liste des équipes pro avec recherche ; chaque carte affiche jeu, pays, aperçu du roster et forme (5 derniers matchs) |
| `/esport/teams/[id]`   | Fiche équipe : logo, jeu, pays, forme, stats (bilan, win rate, série, adversaires), roster cliquable, palmarès, anciens joueurs, matchs paginés |
| `/esport/players`      | Liste des joueurs pro avec recherche ; chaque carte affiche jeu, pays, nom réel, rôle, équipe (logo) et ses 5 derniers matchs |
| `/esport/players/[id]` | Fiche joueur : photo, rôle, équipe, nationalité |
| `/esport/live`         | Streams en direct des matchs en cours           |
| `/esport/predictions`  | Pronostics : solde, règles en 3 étapes, résumé et liste filtrable de mes pronostics, classement par gain net |
| `/esport/fantasy`      | Page « Bientôt disponible » : règles prévues et lien vers les pronostics |

### Pronostics

- Le joueur mise des GU Coins sur le vainqueur d'un match à venir, depuis le
  détail d'un match du calendrier ou la fenêtre de pari d'un tournoi.
- Bon pronostic : gain de 2 fois la mise (`PREDICTION_PAYOUT_MULTIPLIER` dans
  `src/lib/utils/predictionSummary.ts`, miroir de `settle_esport_match`).
- Règlement automatique en fin de match (`/api/internal/esport/resolve-predictions`).
- Voir `docs/systems/coin-ledger.md` pour le ledger GU Coins.

### Fantasy

Non disponible : pas de liste de ligues, pas de modèle de prix des joueurs pro
(ajout/retrait de joueurs en 501), pas de calcul de points. La page explique les
règles prévues en attendant.

## Architecture

### Services

| Service                 | Fichier                                     | Rôle                                            |
| ----------------------- | ------------------------------------------- | ----------------------------------------------- |
| `esportCalendarService` | `src/lib/services/esportCalendarService.ts` | Tournois upcoming/running, cache 15min          |
| `esportResultsService`  | `src/lib/services/esportResultsService.ts`  | Tournois passés + matchs terminés, cache 15min  |
| `esportTeamService`     | `src/lib/services/esportTeamService.ts`     | Liste/détail équipes avec roster, cache 15min   |
| `esportTeamProfileService` | `src/lib/services/esportTeamProfileService.ts` | Stats, matchs paginés, palmarès et anciens joueurs d'une équipe, cache 5min |
| `esportPlayerService`   | `src/lib/services/esportPlayerService.ts`   | Liste/détail joueurs pro, cache 15min           |
| `esportLiveService`     | `src/lib/services/esportLiveService.ts`     | Streams extraits des matchs running, cache 2min |
| `gameRankService`       | `src/lib/services/gameRankService.ts`       | Rangs compétitifs multi-jeux, cache 1h          |

### API Routes

| Route                          | Méthode | Description                                    |
| ------------------------------ | ------- | ---------------------------------------------- |
| `/api/esport/calendar`         | GET     | `?game=` filtre, `?games_only=true` liste jeux |
| `/api/esport/results`          | GET     | `?game=` filtre                                |
| `/api/esport/teams`            | GET     | `?search=` recherche                           |
| `/api/esport/teams/[id]`       | GET     | Détail équipe + roster, anciens joueurs, palmarès, forme |
| `/api/esport/teams/[id]/stats` | GET     | Stats de l'équipe sur tous ses matchs terminés |
| `/api/esport/teams/[id]/matches` | GET   | `?page=` matchs de l'équipe, du plus récent au plus ancien |
| `/api/esport/players`          | GET     | `?search=` recherche                           |
| `/api/esport/players/[id]`     | GET     | Détail joueur                                  |
| `/api/esport/live`             | GET     | `?game=` filtre                                |
| `/api/players/[id]/game-ranks` | GET     | Rangs compétitifs                              |

### PandaScore Client

`src/lib/pandascore/client.ts` — Client HTTP pour l'API PandaScore avec les
endpoints : videogames, tournaments (all/upcoming/running/past), matches
(all/upcoming/running/past), teams, players.

### Composants

Tous dans `src/components/esport/` :

- `EsportTournamentsContent` — Grille de cartes tournois avec filtres par jeu
- `EsportResultsContent` — Liste de matchs avec scores et winner highlighting
- `EsportTeamsContent` — Grille d'équipes avec recherche
- `EsportTeamDetailContent` — Header équipe + grille roster
- `EsportPlayersContent` — Grille de joueurs avec recherche
- `EsportPlayerDetailContent` — Profil joueur avec badges
- `EsportLiveContent` — Cartes de streams live avec auto-refresh 2min

## Prérequis

- Variable d'environnement `PANDASCORE_API_KEY` configurée
- Optionnel pour les rangs : `RIOT_API_KEY`, `BLIZZARD_ACCESS_TOKEN`,
  `FACEIT_API_KEY`

## i18n

Namespace `esport` dans `src/messages/fr.json` et `en.json` avec sous-namespaces
: `calendar`, `results`, `teams`, `players`, `live`. Namespace
`player.gameRanks` pour les rangs compétitifs.

## Tests

33 tests unitaires dans `test/unit/lib/services/` couvrant les 6 services esport
:

- `esportCalendarService.test.ts` (6 tests)
- `esportResultsService.test.ts` (4 tests)
- `esportTeamService.test.ts` (5 tests)
- `esportPlayerService.test.ts` (5 tests)
- `esportLiveService.test.ts` (6 tests)
- `gameRankService.test.ts` (6 tests)
- `client.test.ts` (11 tests PandaScore client)
