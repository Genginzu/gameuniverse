# Client IGDB : débit, retries et erreurs

## Description

Tous les appels IGDB de l'application (`IGDBService`,
`src/lib/services/igdbService.ts`) passent par `throttledIgdbRequest`
(`src/lib/services/igdbHttp.ts`) :

- **Débit partagé par instance** : une seule file pour tout le processus,
  250 ms minimum entre deux départs (4 req/s) et 8 requêtes en vol au plus,
  les limites documentées par IGDB. Les pauses propres à chaque boucle
  (bulk-import, global-sync, cron popularité) s'ajoutent par-dessus.
- **Retries** : 429 et 5xx sont relancés jusqu'à 4 tentatives, avec
  `Retry-After` si IGDB l'envoie (max 10 s), sinon un backoff exponentiel
  (500 ms, 1 s, 2 s). Après la dernière tentative : `IgdbUnavailableError`.
- **Token Twitch** : un 401 vide le cache du token et relance une fois.

## Erreurs

- Un 429 / 5xx persistant **lève** une erreur : il n'est jamais lu comme
  « pas de donnée ». Une phase global-sync qui échoue ne marque donc pas ses
  lignes comme synchronisées, et le cron popularité n'écrit pas de primitives
  nulles.
- Les helpers batch (`getScreenshotsBatch`, `getVersionsBatch`,
  `getPlaytimeBatch`, `getPopularityBatch`…) lèvent aussi sur un 4xx.
- Les helpers unitaires historiques (`getTimeToBeat`, `getAgeRatings`,
  `getGameVersions`…) renvoient encore leur valeur vide sur un 4xx.

## Pagination

`getVersionsBatch`, `getPlaytimeBatch` et `getPopularityBatch` paginent par
500 (`limit` / `offset`, tri `id`) jusqu'à 5 000 lignes : un lot n'est plus
tronqué en silence.

## Limites connues

- Le débit est par instance : plusieurs instances Vercel, le cron et les Edge
  Functions (`supabase/functions/_shared/igdb-service.ts`, client séparé) ne
  partagent pas la file. Un limiteur global (token bucket Postgres) reste à
  faire.
- Le bulk-import et l'enrichissement font encore plusieurs appels par jeu au
  lieu des helpers batch.

## Tests

`src/lib/services/__tests__/igdbService.test.ts` (retry 429, erreur après
retries, 401, batch qui lève, pagination). En test (`NODE_ENV=test`), les
délais valent 0 ; `configureIgdbThrottle()` les ajuste.
