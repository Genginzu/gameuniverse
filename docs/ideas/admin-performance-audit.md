# Audit performance & ressources : partie admin

Date : 2026-12-27. Audit en lecture seule (aucun code modifié, aucun build ni
mesure runtime). Périmètre : `src/app/[locale]/admin/**` (67 fichiers),
`src/app/api/admin/**` (123 routes), `src/components/admin/**`,
`src/lib/admin-resource/**`, hooks admin, services appelés, Edge Functions
`supabase/functions/igdb-*`, migrations, crons.

Sévérité : **P0** critique, **P1** haute, **P2** moyenne, **P3** basse.

## Synthèse par priorité

| #   | Sév. | Sujet                                                                 | Coût principal                   |
| --- | ---- | --------------------------------------------------------------------- | -------------------------------- |
| 1   | P0   | Trigger webhook IGDB qui se relance en boucle                         | Edge invocations, DB, ISR writes |
| 2   | P1   | Messages i18n admin absents côté client (régression #484)             | Bug fonctionnel                  |
| 3   | P1   | Auth admin x3 + spinner client qui bloque le SSR                      | Latence, appels Auth             |
| 4   | P1   | Bulk-import « all » : une requête pour tout le catalogue              | Timeout, IGDB, pagination fausse |
| 5   | P1   | `translate-batch` : 50 × ~10 s > `maxDuration = 300`                  | Timeout, coût IA                 |
| 6   | P1   | Bulk delete : 8 requêtes séquentielles par jeu                        | Timeout, DB                      |
| 7   | P1   | Client IGDB sans limiteur global ni retry 429, erreurs = « vide »     | 429, données marquées synchro    |
| 8   | P1   | Boucles navigateur (global-sync ×7, import-all webhooks) sans arrêt   | Invocations Vercel non bornées   |
| 9   | P2   | 27 liens sidebar en prefetch par défaut vers des routes dynamiques    | Invocations + appels Auth        |
| 10  | P2   | Polling esport (2 s / 10 s + 30 s) et webhooks (30 s)                 | ~480 à 1 900 req/h par onglet    |
| 11  | P2   | Aucun rate limit / verrou sur les endpoints admin coûteux             | Google CSE, DeepSeek, IGDB       |
| 12  | P2   | RLS : `is_admin()` / `auth.uid()` non wrappés dans `(select …)`       | CPU DB par ligne                 |
| 13  | P2   | Requêtes : `count: "exact"`, `ilike` sans trigram, listes non bornées | CPU DB, payload                  |
| 14  | P2   | SWR global `revalidateOnFocus: true` hérité par l'admin               | Refetch à chaque focus           |
| 15  | P2   | Tables sans rétention (`pandascore_sync_logs`, `game_import_events`…) | Stockage DB                      |
| 16  | P3   | Divers : TipTap eager, Footer public, fuites `createObjectURL`…       | Bundle, mémoire                  |

---

## P0

### 1. Boucle de re-déclenchement du processeur webhook IGDB

> Corrigé : trigger `AFTER INSERT` seul (`20261227000001`) + claim atomique
> `received → processing` dans `igdb-processor` (hors `force`). Statut
> `needs_review` non ajouté : les conflits restent `received`, sans boucle.

- `supabase/migrations/20261020000001_enable_cron_and_edge_triggers.sql:62-86` :
  trigger `AFTER INSERT OR UPDATE … FOR EACH ROW`, appelle `igdb-processor` dès
  que `NEW.status = 'received'`.
- `supabase/functions/igdb-processor/handlers/games-update.ts:75-76` : en cas de
  conflit d'override, le handler remet `status = 'received'` → l'UPDATE relance
  le trigger → même payload → mêmes conflits → boucle sans fin.
- Chaque tour : 1 invocation Edge, ~6 requêtes DB, et si `appliedFields` non
  vide un callback Vercel `revalidate-games` (2 ISR writes).
- `index.ts:124-129` : `linkEventToGameId` / `linkEventToCharacterId` font un
  UPDATE sur une ligne encore `received` → second traitement concurrent.
- Le commentaire de la migration (l.61) dit que le processeur ignore les statuts
  ≠ `received` : `index.ts:97-131` ne fait pas ce contrôle.
- Correctif :
  - Trigger `AFTER INSERT` seulement (ou
    `AFTER UPDATE OF status WHEN (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'received')`).
  - Statut dédié `needs_review` pour les conflits.
  - Claim atomique dans le processeur :
    `update({status:'processing'}).eq('id',id).eq('status','received')`, sortir
    si 0 ligne (sauf `force`).
- À vérifier en prod : volume d'invocations `igdb-processor` et nombre
  d'événements `received` avec conflits.

---

## P1

### 2. i18n admin : namespaces absents côté client

> Corrigé : `ScopedIntlProvider scope="admin"` remis dans le layout admin (après
> le contrôle d'accès). Le scope `admin` est calculé par
> `i18n-client-namespaces.ts` comme les autres sections (16 namespaces, ~91 Ko
> au lieu de ~180 Ko). `ALL_MESSAGES_SCOPES` supprimé.

- Commit `1977232c` (#484) a retiré `<ScopedIntlProvider scope="admin">` de
  `src/app/[locale]/admin/layout.tsx`.
- Seul provider restant : `[locale]/layout.tsx` avec le scope `root` (`auth`,
  `common`, `errors`, `legal`).
- Tous les composants client admin appellent `useTranslations("admin…")`,
  `navigation`, `footer`, `webhooks`, `adminAchievements` → `MISSING_MESSAGE`.
- À confirmer visuellement (clés brutes affichées ?).
- Correctif : remettre le provider dans le layout admin, mais avec une liste de
  namespaces ciblée (voir 2b), pas tout le dictionnaire.

**2b.** `src/i18n/client-messages.ts:13-15` : le scope `admin` renvoie tout
`fr.json` (~235 Ko, dont ~66 Ko pour `admin`), sérialisé deux fois (HTML + RSC)
à chaque chargement complet. Donner au scope `admin` une vraie liste dans
`scripts/dev/i18n-client-namespaces.ts` (`ALL_MESSAGES_SCOPES` l.25-26) et
mettre à jour `docs/systems/client-translations.md:17`.

### 3. Auth admin répétée et rendu bloqué

> Corrigé : le layout serveur passe `{ id, email, role }` à `AdminLayout`, qui
> l'expose via `AdminAuthProvider`. `useAdminAuth` lit ce contexte (plus de
> `getUser()` navigateur), le spinner et les branches 401/403 client sont
> retirés, les appels ignorés (`esport`, `esport/sync`, `global-sync`)
> supprimés, `/admin` redirige côté serveur. Option `getClaims()` dans
> `defineRoute` non faite.

- Serveur : `admin/layout.tsx:23-34` → `getUser()` (appel réseau Auth). Correct.
- Client : `AdminLayout.tsx:20-21` → `useAuth()` + `useAdminAuth()`, ce dernier
  refait `getUser()` (`useAdminAuth.ts:37`).
- `AdminLayout.tsx:62-71` : spinner tant que l'auth client n'est pas résolue →
  le HTML SSR ne contient pas `children`, les fetchs SWR démarrent après.
- Pages qui rappellent `useAdminAuth()` (2ᵉ `getUser()` navigateur) : `games`,
  `characters`, `reviews`, `esport`, `esport/sync`, `global-sync` (résultat
  ignoré sur les 3 derniers).
- API : `routeEnvironment.ts:25-32` → `getUser()` à chaque requête admin.
- Bilan d'une page liste avec 2 requêtes SWR : 4 à 5 appels Supabase Auth en
  série/partiel.
- Correctif :
  - Résoudre `{ id, email, role }` dans le layout serveur, passer via prop ou
    contexte mémoïsé ; supprimer les branches `loading` / `!authUser` /
    `!canRead` de `AdminLayout`.
  - `useAdminAuth` lit ce contexte au lieu d'appeler `getUser()`.
  - Option : `getClaims()` (vérification JWT locale) dans `defineRoute` pour
    `auth: "admin"` en lecture ; garder `getUser()` pour les actions
    destructrices (révocation immédiate).
- `admin/page.tsx:1-14` : redirection client via `useEffect` → double rendu
  dynamique. Remplacer par `redirect()` serveur.

### 4. Bulk-import « all » dans une seule requête

> Corrigé : `maxDuration = 300` sur les 3 routes de synchro, budget de travail
> de 240 s par requête, keyset `id > cursor` (plus d'offset), arrêt sur
> déconnexion du client (`request.signal` + `cancel` du stream), `.max(200)` sur
> `gameIds` / `games`. En mode « all », chaque requête traite un chunk et
> renvoie `nextCursor` dans `done` ; `useBulkFieldSync` (partagé jeux /
> personnages) enchaîne les chunks. Le mode « all » suit l'ordre des id, plus
> celui des vues. Verrou de job non ajouté (voir point 11).

- `src/app/api/admin/bulk-import/sync/route.ts` : pas de `maxDuration`.
- `gameFieldSyncStream.ts:16-19, 92-100` : boucle sur tout le catalogue par
  pages de 1 000, 2 workers × 500 ms → ~4 jeux/s, donc ~1 200 jeux max en 300 s.
- Bug de pagination : `offset += page.rowCount` sur un ensemble filtré
  `is(column, null)` qui rétrécit à chaque synchro → saute ~la moitié des lignes
  (`gameFieldGaps.ts:118-138`).
- `createSseStream` ne lit pas `request.signal` : le travail continue après
  fermeture de l'onglet.
- Mode normal : `gameIds` sans `.max()`.
- Même structure : `bulk-import-characters/sync`, probablement `sync-metascore`.
- Correctif : boucle pilotée par chunks (comme global-sync) ou job DB + Edge
  (comme esport), relire toujours offset 0 ou keyset `id > last`, verrou de job,
  `maxDuration = 300`, `.max(200)` sur `gameIds`.

### 5. `translate-batch` dépasse son budget

> Corrigé : `.max(20)`, pool de 3 traductions en parallèle, budget de 200 s (les
> entités non démarrées renvoient une erreur au lieu d'être coupées),
> traductions déjà complètes ignorées sans appel IA (`isTranslationComplete`),
> plus de refresh des stats dans la route batch : le client appelle
> `refresh-stats` une fois en fin de sélection. Chunk client passé de 5 à 6. La
> route unitaire `translate` garde son refresh (une action par clic).

- `translate-batch/route.ts:12-13` : `maxDuration = 300`, ~10 s par entité,
  boucle séquentielle.
- `src/lib/validations/admin-translation.ts:37` : `.max(50)` → ~500 s.
- Le stream est coupé, `refreshTranslationStats` (l.42) ne tourne pas.
- `translateEntity` ne vérifie pas si la traduction existe déjà avant l'appel IA
  payant (`translationEntityService.ts:79-108`).
- `translate/route.ts:49-55` : `refresh_translation_stats` à chaque traduction
  unitaire (corps SQL non audité).
- Correctif : `.max(20)` ou chunking client, pool de concurrence 2-3, skip des
  traductions existantes, refresh stats différé.

### 6. Bulk delete de jeux : N+1 séquentiel

> Corrigé : plus de vérification après suppression (CASCADE suffit) dans
> `bulkDeleteGames` et `deleteAdminGame`. `verifyGameDeletionConsistency` (route
> `verify-deletion`) fait 8 requêtes `.in()` en parallèle. `.max(100)` sur
> `game_ids`. Broadcast `game_updates` supprimé (aucun abonné).
> `bulkUpdateGames` lit les slugs via `.update().select("slug")`.
> `createAdminGame` n'invalide plus de page.

- `src/lib/realtime-updates.ts:128-185` (`verifyGameDeletionConsistency`) : pour
  chaque jeu, 1 requête `games` + 7 tables liées, toutes `await` en série → 8 ×
  N round trips.
- Appelé par `bulkDeleteGames` (`bulkGameOperations.ts:59`) dont `game_ids` n'a
  pas de `.max()` (`src/lib/validations/game.ts:223`) et par
  `games/verify-deletion` (max 100 → 800 requêtes).
- Redondant avec `ON DELETE CASCADE`.
- Correctif : supprimer l'appel, ou 8 requêtes `.in("game_id", ids)` en
  `Promise.all`; `.max(100)` sur le schéma.
- Connexe : `broadcastGameUpdate` (`realtime-updates.ts:22-39`) envoie un
  broadcast REST attendu à chaque écriture de jeu ; supprimer si personne
  n'écoute `game_updates`, sinon `after()`.
- `bulkUpdateGames` relit les slugs (`invalidateGameCache`) : utiliser
  `.update(...).select("slug")`.
- `createAdminGame.ts:100` invalide une page qui n'existe pas encore.

### 7. Client IGDB

> Corrigé : file partagée par instance (4 req/s, 8 en vol) dans `igdbHttp.ts`,
> retry 429/5xx avec backoff / `Retry-After` puis `IgdbUnavailableError`, token
> vidé et relance sur 401. Les helpers batch lèvent sur erreur (plus de
> `markPhaseSynced` sur un lot throttlé, plus de primitives nulles au cron) et
> paginent par 500. Restent : limiteur global multi-instances, appels batch dans
> bulk / enrich, client Edge séparé. Voir `docs/systems/igdb-client.md`.

- `igdbService.ts:94-112` : `fetch` nu, aucun limiteur partagé, aucun retry 429.
  Les pauses (`gameFieldSyncStream`, `syncBatch`, `popularityRefreshService`)
  sont par instance : 2 onglets + cron + Edge = dépassement de 4 req/s.
- `queryOrFallback` (l.122-134), `batchGames` (l.340-349), `getVersionsBatch`,
  `getPlaytimeBatch`, `getPopularityBatch` (l.303-321), etc. renvoient vide sur
  erreur HTTP → les phases global-sync appellent `markPhaseSynced`
  (`phaseBatch.ts:86-96`) : un lot throttlé est marqué synchro sans données.
- Cron popularité : un 429 écrit des primitives nulles pour 150 jeux.
- `getVersionsBatch` / `getPlaytimeBatch` / `getPopularityBatch` : `limit 500`
  qui peut tronquer silencieusement.
- Bulk et enrich n'utilisent pas les helpers batch (`where id = (...)`) :
  plusieurs appels IGDB par jeu (`override-aware-sync.ts:46-75`).
- Token Twitch : cache statique par instance, pas d'invalidation sur 401.
- Correctif : retry avec backoff dans `igdbFetch`, lever une erreur sur 429/5xx,
  limiteur global (token bucket Postgres) ou verrou de job unique.

### 8. Boucles pilotées par le navigateur

> Corrigé : `useLoopStop` (drapeau levé au démontage + confirmation
> `beforeunload` pendant un traitement) dans `useBatchSync`,
> `useGlobalDownload`, `useGlobalSyncImport`, `useGlobalColorsSync`,
> `useGlobalMetascoreSync` ; `useBulkFieldSync` (bulk-import jeux / personnages)
> annule sa requête au démontage. « Import all » des webhooks : `for…of`
> séquentiel, arrêt au démontage, un seul refresh final. Restent : job serveur +
> polling à terme, pas de pause ajoutée entre lots (le débit IGDB est borné côté
> serveur, point 7).

- `useBatchSync.ts:42-76` : `while (!stopRef.current) await post()` sans pause ;
  monté 6 fois + `useGlobalSyncImport` + `useGlobalDownload` sur
  `admin/global-sync/page.tsx:41-47`.
- Aucun `stopRef.current = true` au démontage : après navigation SPA la boucle
  continue sans bouton Stop.
- `useGlobalSyncImport` : refetch de la liste (100 lignes) tous les 20 lots.
- `WebhookEventList.tsx:102-139` (Import all) : un `setTimeout(i × 1000)` par
  id, jamais annulé, sans attente de fin → imports qui se chevauchent, ~3
  requêtes par id, `onRefresh()` à chaque succès, en plus du polling 30 s.
- `useBulkImport` / `useBulkImportCharacters` : `AbortController` présent mais
  pas d'`abort()` au démontage.
- Correctif : stop au démontage + `beforeunload`, `for…of` séquentiel pour
  l'import all avec un seul refresh final, à terme job serveur + polling.

---

## P2

### 9. Prefetch de la sidebar

> Corrigé : `prefetch={false}` sur les liens de `AdminSidebarNav` (desktop et
> drawer), Footer public retiré de `AdminLayout`. Le scope client `admin` perd
> `footer` et `legal`.

- `AdminSidebarNav.tsx:20-94, 128-136` : 27 `<Link>` sans `prefetch`. Routes
  admin toutes dynamiques (`force-dynamic`) → chaque prefetch = invocation qui
  exécute les layouts `[locale]` + admin (dont `getUser()`).
- `AdminSidebar` rend la nav deux fois (desktop + drawer).
- Footer public (`AdminLayout.tsx:130`) ajoute des liens publics prefetchés et
  le namespace `footer`.
- Correctif : `prefetch={false}` sur la nav admin, retirer le Footer public.

### 10. Polling

> Corrigé : `useEsportSyncJobs` interroge les jobs toutes les 4 s seulement
> pendant un job actif (0 sinon, relance via `mutate` après les actions) et
> rafraîchit l'historique à la fin du job (plus de polling 30 s).
> `useWebhookEvents` utilise le fetcher global (lève sur non-2xx) et ne poll (10
> s) que si un événement listé est `processing` ou `received` depuis moins de 2
> min. `SyncJobCard` coupe son timer 1 s hors job actif.

- `esport/sync/page.tsx:30-53` : jobs toutes les 2 s (job actif) ou 10 s
  (inactif) + historique 30 s → ~480 req/h au repos, ~1 900 req/h pendant un
  job. Correctif : `0` sans job actif, relancer après `startFullSync` /
  `runIncrementalSync`, 3-5 s en actif, historique rafraîchi à la fin du job.
- `useWebhookEvents.ts:46-48` : `refreshInterval: 30000` permanent + fetcher
  maison qui ne lève pas sur non-2xx (corps d'erreur mis en cache).
- `SyncJobCard.tsx:29-32` : interval 1 s (CPU seulement).

### 11. Pas de rate limit ni verrou sur les endpoints coûteux

> Corrigé : actions `adminImageSearch`, `adminTranslate`, `adminBulkSync`,
> `adminEsportSync` dans `RATE_LIMITS`. Verrou de job expirant (`job_locks`,
> migration `20261227000002`, `withJobLock`) sur les 13 phases global-sync et
> les 3 routes bulk-import sync (409 si déjà pris, libéré à la fin du flux SSE).
> `ai-image-search` : HEAD en parallèle, `maxDuration = 30`, cache 1 h par
> instance, `imgType=photo` seulement pour le portrait, corps d'erreur CSE plus
> journalisé. Pas de rate limit sur global-sync (le verrou suffit). Voir
> `docs/systems/job-locks.md`.

- `RATE_LIMITS` (`rateLimitService.ts:9-40`) : aucune action admin.
- Exposés : `ai-image-search` (Google CSE, 100 req/jour gratuites), `translate`
  / `translate-batch` (DeepSeek), `bulk-import*/sync`, phases global-sync,
  `esport/*-sync` (PandaScore, verrou déjà en place pour full-sync).
- `ai-image-search/route.ts` : 5 HEAD séquentiels à 5 s → ~35 s, pas de
  `maxDuration`, pas de cache par personnage ; bug `imgType` = `"photo"` dans
  les deux branches (l.75).
- Global-sync : pas de claim, 2 runners traitent les mêmes lignes.
- Correctif : actions admin dans `RATE_LIMITS`, verrou (advisory lock ou ligne
  de job), HEAD en parallèle, `maxDuration = 30`.

### 12. RLS évaluée par ligne

> Corrigé : migration `20261227000003` qui réécrit (`ALTER POLICY`) toutes les
> policies `public` et `storage` avec `(SELECT public.is_admin())` et
> `(SELECT auth.uid())` (en local : 142 et 143 policies, 0 appel nu restant).
> Règle ajoutée à `docs/systems/database-privileges.md` et au steering
> `database.md`. Option `getSupabaseAdmin()` dans les routes admin non faite.

- `is_admin()` (`20261018000006_is_admin_app_metadata.sql:17-33`) : plpgsql
  `STABLE SECURITY DEFINER`, lecture `auth.users`.
- Policies avec `public.is_admin()` nu :
  `20260425000004_fix_rls_always_true.sql` (66 occurrences),
  `20261018000007_admin_policies_use_is_admin.sql:22-64`. Seules 4 occurrences
  utilisent `(select public.is_admin())` ; 18/288 pour `auth.uid()`.
- 63 routes admin passent par le client cookie, donc par la RLS.
- Correctif : migration qui recrée les policies avec
  `(select public.is_admin())` et `(select auth.uid())`. Option :
  `getSupabaseAdmin()` dans les routes admin après `auth: "admin"` (pas de RLS).

### 13. Requêtes et index

> Corrigé : migration `20261227000004` avec index trigram sur
> `igdb_global_sync.name`, `esport_{teams,players,tournaments,matches}.name`,
> `platform_game_matches.name`, et RPC `count_games_missing_fields` (un seul
> scan, `NOT EXISTS` au lieu de `NOT IN (uuids)` dans l'URL) et
> `list_games_missing_field` (page + total en fenêtre), appelées en service
> role. Liste global-sync : limite 100 par défaut, 200 max,
> `count: "estimated"`. Webhook events : colonnes explicites, `payload->>name`
> seul au lieu du JSON complet (l'index `(entity_type, status, created_at DESC)`
> existait déjà). Mode « all » du bulk-import : aperçu de 100 lignes au lieu de
> `limit=99999`. Comptes personnages en parallèle. Suite : recherche reviews /
> commentaires en RPC paginée et triée en SQL (`list_admin_reviews`,
> `list_admin_comments`, migration `20261227000006`), colonnes explicites sur
> les listes esport (plus de JSON `streams`), RPC `get_admin_games_listing`
> réduite aux colonnes affichées (migration `20261227000007`).

- Global-sync liste : `limit` par défaut 1 000 (`global-sync/route.ts:13`),
  `count: "exact"` + `ilike '%x%'` sur `igdb_global_sync.name` sans trigram
  (`listEntries.ts:31-37`). Côté client `useGlobalSync` demande 100.
- `countMissingGameFields` (`gameFieldGaps.ts:27-58`) : lit toute la table
  `game_field_overrides`, puis un `count: "exact"` séquentiel par champ avec
  `NOT IN (liste d'UUID)` dans l'URL. Idem `listGamesMissingField`. Pas d'index
  partiel par colonne manquante.
- Recherche reviews / commentaires (`adminReviewListService.ts:117-155`,
  `admin-comments/commentList.ts:74-109`) : ensembles d'IDs non bornés puis
  `.in("id", …)` → risque d'URL trop longue. Passer en RPC paginée.
- Esport admin (`adminEsportService.ts`) : `select("*")`, `count: "exact"`,
  `ilike` sans trigram sur `esport_*.name`.
- Webhook events (`adminWebhookEventService.ts:114-118`) : `select("*")` renvoie
  le payload JSON complet en liste ; index composite `(status, created_at DESC)`
  manquant.
- `listAdminGames` renvoie `description`, `system_requirements` et toutes les
  traductions par ligne.
- `useBulkImport.ts:50-52` : `limit=99999` en mode « all » juste pour un total.
- `countRemaining` (`phaseBatch.ts:44-52`) : count exact par lot, couvert par
  index partiels → acceptable.
- Index à ajouter : trigram `igdb_global_sync.name`, `esport_players.name`,
  `esport_matches.name`, `platform_game_matches.name` ; composite webhook
  events.

### 14. Configuration SWR et data fetching des formulaires

> Corrigé : `<SWRConfig revalidateOnFocus: false>` dans `AdminLayout`. Données
> de référence du formulaire jeu via SWR (`useGameFormReferenceData`, dédup 10
> min, pas de revalidation au focus ni si périmé) ; `refreshGamePlatforms` met à
> jour le cache. `/overrides` chargé une fois pour `useGameOverrides` et
> `useGameSync` (`useGameOverrideRows`, clé SWR partagée) : une synchro de champ
> = POST + 1 relecture. Recherche des jeux similaires : la requête précédente
> est annulée à chaque frappe. Vérifié : `mutate(matcher)` de
> `useAdminEntityForm` ne refetch que les clés montées (SWR 2), pas toutes les
> pages en cache. Suite : jeux assignés d'un personnage chargés en un appel
> (`/api/admin/games/summaries`), recherche d'espèce côté serveur, suppression
> optimiste dans `useAdminResource` (rollback si le DELETE échoue).

- `SWRProvider.tsx:21-28` : `revalidateOnFocus: true`, `dedupingInterval: 5000`
  hérités par webhooks, library-sync, bulk-import, translations, esport sync.
  Les listes CRUD (`useListingQuery`) le désactivent déjà. Correctif :
  `<SWRConfig>` admin avec `revalidateOnFocus: false`.
- `useAdminEntityForm.ts:71` : après chaque submit, `await mutate(matcher)`
  revalide toutes les clés de la collection (pages, tris, détails).
- `useAdminResource` : suppression sans update optimiste.
- `useGameForm.ts:98-139` : gros appel `reference-data` en `fetch` brut à chaque
  ouverture, sans cache. Passer en SWR avec `dedupingInterval` long.
- `useCharacterForm.ts:84-145` : 3 listes de 100 + 1 requête par jeu assigné
  hors top 100 (N+1), sans cache.
- `/overrides` chargé par `useGameOverrides` et `useGameSync` séparément ; une
  synchro de champ coûte ≥ 4 requêtes.
- `CharacterFormSpeciesTab.tsx:13-14` : filtre en mémoire sur une page de 20.
- `GameFormSimilarGamesTab.tsx:38-52` : debounce manuel sans abort (race).

### 15. Rétention et crons

> Corrigé : migration `20261227000005` avec purges pg_cron quotidiennes
> (`pandascore_sync_logs` après 30 j, jobs terminés après 30 j,
> `game_import_events` après 7 j) et retrait du job pg_cron
> `refresh-trending-scores` (le cron Vercel recalcule déjà les scores).
> `cron/sync-libraries` : `maxDuration = 300` et budget de 240 s (comptes
> restants reportés au run suivant). Purge de compte : listing Storage récursif
> et paginé. Suite : un payload IGDB identique reçu dans les 24 h est ignoré à
> la réception (`record_igdb_webhook_event`, migration `20261227000008`), sans
> relancer `igdb-processor`.

- Sans purge : `pandascore_sync_logs` (~288 lignes/jour),
  `pandascore_sync_jobs`, `game_import_events`.
- `refresh_trending_scores()` lancé deux fois par semaine : cron Vercel lundi
  05:00 et pg_cron lundi 05:45 (`20261022000002_trending_score.sql:164-168`).
  Garder un seul.
- `cron/sync-libraries` : pas de `maxDuration`, 50 utilisateurs en série.
- `accountPurgeService.ts:30` : `storage.list(userId, { limit: 1000 })` non
  récursif → fichiers orphelins.
- Webhooks : aucune déduplication des événements IGDB (rafales et renvois).

---

## P3

- TipTap importé statiquement dans `AdminReviewForm.tsx:10` : `next/dynamic`.
- ~60 pages `"use client"` sans `generateMetadata` : shell serveur + composant
  client « Content » comme `account-deletions`.
- Iconify chargé depuis l'API distante (pas de bundle offline).
- Aperçus d'images de formulaire en `unoptimized` (taille originale).
- `useImageUpload.ts:74-88` : `createObjectURL` sans `revoke` du précédent ni au
  démontage.
- `useBackgroundSync.ts:54-56` (page publique) : `setTimeout(router.refresh)`
  jamais nettoyé.
- `getSupabaseAdmin()` recrée un client à chaque appel (`supabase-admin.ts`).
- Logs volumineux : `bulkGameOperations.ts:50` (`deletionSummary` complet),
  `ai-image-search/route.ts:82`.
- `admin/loading.tsx` peu visible en thème clair.
- `src/i18n/request.ts` : config morte qui appelle `headers()`.
- `webhooks/events/[eventId]/apply` : `fetch` vers l'Edge Function sans timeout.

## Vérifié OK

- `src/proxy.ts` : next-intl seul, aucun appel Supabase, exclut `/api` et
  assets.
- Layout admin `force-dynamic` : pas de prérendu au build, pas d'ISR write.
- Images : `remotePatterns: []`, `AppImage` partout, pas de quota
  d'optimisation.
- Listes CRUD paginées serveur (20/page), `keepPreviousData`, pas de refetch au
  focus ; recherche sur submit.
- `listAdminGames` via une RPC unique, limite 100.
- `revalidatePages.ts` : uniquement des chemins par slug, aucun `revalidateTag`.
- Esport full-sync : job DB + Edge Function + verrou 409 + retry 429.
- Rétention en place : `igdb_webhook_events` 7 j, `rate_limit_events` 1 j,
  `cron.job_run_details` 7 j.
- Pas de Sentry, pas de vue matérialisée, triggers `games` légers, logger sobre.
- Aucun code admin dans les bundles publics.

## Non couvert (à auditer ensuite)

- Corps SQL : `get_admin_games_listing`, `refresh_translation_stats`,
  `get_translation_entities`, `list_franchises`, `set_games_metadata`.
- `supabase/functions/_shared/igdb-service.ts`, `webhook-diff-applier.ts`,
  `gameImportService` (appels IGDB par import).
- `characterFieldSyncStream`, `metascoreSyncStream`, `mediaPhases`,
  `scorePhases`, `uploadService` (taille, compression, orphelins).
- Mesures réelles : taille des chunks par route admin (bundle analyzer), nombre
  réel de prefetchs sous le segment cache de Next 16, métriques Vercel et
  Supabase (invocations, durée, CPU DB).
