# Synchronisation PandaScore

Système de synchronisation des données esport (équipes, joueurs, tournois,
matchs) depuis l'API PandaScore. Toute la logique de sync est hébergée sur
**Supabase Edge Functions** ; Vercel ne fait que déclencher et afficher.

## Architecture

```
                pg_cron */5 * * * *
                       │
                       ▼
         ┌──────────────────────────────┐
         │ pandascore-incremental       │  Edge Function
         │  - lock applicatif           │
         │  - fetch /additions /changes │
         │    /deletions  since=cursor  │
         │  - upsert dans esport_*      │
         │  - écrit sync_logs + cursor  │
         └──────────────────────────────┘
                       ▲
                       │  POST manuel
   ┌───────────────────┼─────────────────────┐
   │ Admin "Sync incrémentale"               │
   │ → /api/admin/esport/incremental-sync    │  Vercel
   │ → proxy vers la même Edge Function      │
   └─────────────────────────────────────────┘

   ┌─────────────────────────────────────────┐
   │ Admin "Sync globale"                    │  Vercel
   │ → /api/admin/esport/full-sync           │
   │ → INSERT pandascore_sync_jobs (pending) │
   └─────────────────────┬───────────────────┘
                         │
                         ▼ POST direct (service-role)
         ┌──────────────────────────────┐
         │ pandascore-full-sync         │  Edge Function
         │  - claim job (status=running)│
         │  - boucle ≤30s :            │
         │     fetch 1 page de l'entité │
         │     upsert + advance cursor  │
         │  - si pas done :             │
         │     status=pending +         │
         │     self-reschedule (HTTP)   │
         │  - si done : status=completed│
         └──────────────────────────────┘
```

L'admin Vercel garde uniquement :

- l'UI admin esport sync
- les routes minces qui déclenchent / consultent
- les callbacks internes appelés depuis les Edge Functions

## Fonctionnalités

| Action                   | Déclencheur                      | Mécanisme                              |
| ------------------------ | -------------------------------- | -------------------------------------- |
| Sync incrémentale auto   | pg_cron toutes les 5 minutes     | `pandascore-incremental` Edge Function |
| Sync incrémentale manuel | Bouton admin "Sync incrémentale" | Proxy Vercel → même Edge Function      |
| Sync globale manuel      | Bouton admin "Sync complète"     | Job en queue + Edge Function chunked   |

### Sync incrémentale

Lit `pandascore_sync_state.last_incremental_at` (cursor) et appelle l'API
PandaScore Incidents (`/additions`, `/changes`, `/deletions`) avec
`since=<cursor>`. Sur une fenêtre de 5 minutes, le delta est typiquement de
quelques dizaines d'incidents. Le cursor est avancé à `now()` uniquement en cas
de succès complet.

Si un fetch d'incidents échoue (429, 5xx, réseau ; classé par
`classifyFetchError`), le run échoue **avant tout upsert** : le cursor n'est pas
avancé (le prochain run reprend la même fenêtre), la ligne
`pandascore_sync_logs` passe en `failed` avec la raison en tête de
`error_message` (`[rate_limited] …`, `[transient] …`, `[fatal] …`), et la
réponse est `429` (rate limit) ou `500` avec `{ ok: false, reason }`.

Les échecs par élément ne font pas échouer le run : fetch par id ou upsert en
erreur, et ids au-delà du plafond de 500 par type. Ces ids vont dans la file
`pandascore_retry_ids` (migration `20261228000004`). Chaque run reprend les ids
de la file avec son propre delta (les ids frais passent en premier sous le
plafond), les retire une fois synchronisés ou supprimés côté PandaScore, et
incrémente `attempts` en cas de nouvel échec. Après 10 échecs, l'id reste en
table pour diagnostic mais n'est plus repris.

Un verrou applicatif (`pandascore_sync_state.incremental_running_since`) empêche
le cron et le bouton manuel de tourner simultanément. Le verrou est auto-libéré
après 6 minutes (au cas où une invocation crashée).

### Sync globale (chunked)

Pour rapatrier ou réparer la totalité des entités (~100k matchs), une sync ne
peut pas tenir dans une seule invocation Edge Function (limite de 150 s sur ce projet). Le flow
utilise un **job persistant** :

1. L'admin clique "Sync complète" → insertion dans `pandascore_sync_jobs` avec
   `status='pending'`, `cursor={}`.
2. La route Vercel POST directement la fonction `pandascore-full-sync` avec le
   `jobId` (fire-and-forget). `pandascore-full-sync`.
3. La fonction claim atomiquement le job (transition `pending` → `running`),
   puis boucle pendant ≤30s ou 20 pages :
   - fetch 1 page de l'entité courante (teams → tournaments → players → matches)
   - bulk-upsert
   - avance le cursor (`page+1` ou `done=true` si page partielle)
4. À l'expiration du budget, persiste le cursor, repasse en `pending`, et
   re-déclenche la fonction par un POST HTTP interne (self-reschedule immédiat
   plutôt que d'attendre le webhook UI).
5. Quand toutes les entités ont `done=true`, le job passe `completed`. Un job
   `kind='entity'` ne parcourt que les clés de cursor de son entité.

Les compteurs sont incrémentés atomiquement par la RPC
`increment_pandascore_job_progress` (service role uniquement). Un échec de page
porte une raison typée : `rate_limited` (429) ou `fatal` (4xx, clé API absente)
→ job `failed` ; `transient` (5xx, réseau, timeout) → re-planifié sur la même
page.

L'UI admin poll `/api/admin/esport/sync-jobs` toutes les 4 s pendant un job
actif (aucun polling au repos) pour afficher la progression.

## Configuration

### Variables d'environnement Vercel

```env
# Lecture/écriture des tables esport via Edge Function
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...

# Secret partagé pour les callbacks Edge → Vercel
# (reconcile-history, resolve-predictions)
EDGE_CALLBACK_SECRET=<secret-fort-32+ chars>
```

### Secrets Supabase Edge Functions

```bash
supabase secrets set PANDASCORE_API_KEY=...
supabase secrets set VERCEL_CALLBACK_BASE_URL=https://<domain>.com
supabase secrets set EDGE_CALLBACK_SECRET=<même valeur que EDGE_CALLBACK_SECRET côté Vercel>
# SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont auto-injectés
```

> ℹ️ À retirer : l'ancien nom `VERCEL_CALLBACK_SECRET` n'est plus lu par les
> Edge Functions (repli supprimé, prod migrée vers `EDGE_CALLBACK_SECRET`). Seul
> `EDGE_CALLBACK_SECRET` est à configurer.

### pg_cron

Configurer la planification toutes les 5 minutes via le Dashboard Supabase
(**Database → Cron**, ou directement via SQL Editor) :

```sql
SELECT cron.schedule(
  'pandascore-incremental-5min',
  '*/5 * * * *',
  $$
    SELECT net.http_post(
      url := 'https://<project-ref>.supabase.co/functions/v1/pandascore-incremental',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
      ),
      body := '{}'::jsonb
    );
  $$
);
```

> ℹ️ `current_setting('app.settings.service_role_key')` n'est pas exposé sur
> Supabase managed. Préférer la création via le Dashboard UI qui injecte la
> service-role en interne.

Un second cron de **watchdog** (1 minute) doit aussi être configuré pour éviter
qu'un job de full-sync reste bloqué si le self-rescheduling de l'Edge Function
échoue (CPU limit, redémarrage edge, etc.) :

````sql
SELECT cron.schedule(
  'pandascore-full-sync-watchdog-1min',
  '* * * * *',
  `$`$
    SELECT net.http_post(
      url := 'https://<project-ref>.supabase.co/functions/v1/pandascore-full-sync',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
      ),
      body := jsonb_build_object('jobId', j.id)
    )
    FROM public.pandascore_sync_jobs j
    WHERE j.status = 'pending'
      AND (j.last_chunk_at IS NULL OR j.last_chunk_at < now() - interval '30 seconds')
    LIMIT 1;
  `$`$
);
```r

Le `WHERE` filtre les jobs `pending` dont le dernier chunk date de plus
de 90 secondes. Si le self-reschedule a marché, `last_chunk_at` aura été
avancé et le watchdog ne fait rien.

### Database Webhook UI (déclencheur du full-sync)

Non requis. La route Vercel `/api/admin/esport/full-sync` invoque
directement l'Edge Function après avoir inséré le job (fire-and-forget,
service-role bearer). Les chunks suivants sont auto-déclenchés par
l'Edge Function elle-même via `lib/reschedule.ts`.

## Structure du code

### Côté Supabase (Deno)

````

supabase/functions/ ├── _shared/ │ └── pandascore/ │ ├── types.ts # PandaScore*
types port │ ├── client.ts # HTTP client + retry + timeout │ ├── helpers.ts #
fetchOnePage/fetchAllPages, errorCollector │ ├── sync-error-collector.ts #
ledger plafonné (50) + résumé typé `dropped` │ ├── sync-run/ # cursor, scope
entity, échecs typés, transitions de statut │ ├── mappers.ts # PandaScore object
→ Supabase row │ └── vercel-callbacks.ts # reconcile-history +
resolve-predictions │ ├── pandascore-incremental/ │ ├── index.ts # entry point +
orchestration │ ├── lib/ │ │ ├── lock.ts # acquire/release sur sync_state │ │
└── log-entry.ts # adapter pandascore_sync_logs │ └── handlers/ │ └──
sync-by-ids.ts # 1 fonction par type d'entité │ └── pandascore-full-sync/ ├──
index.ts # claim + chunked loop + reschedule ├── lib/ │ ├── job-store.ts #
adapter pandascore_sync_jobs (claim, RPC progress, mark-*) │ └── reschedule.ts #
self-rescheduling HTTP └── handlers/ └── process-page.ts # fetch 1 page + upsert

```

### Côté Vercel (Next.js)

```

src/ ├── app/api/ │ ├── admin/esport/ │ │ ├── incremental-sync/route.ts # POST
proxy Edge │ │ ├── full-sync/route.ts # POST insère job │ │ ├──
sync-jobs/route.ts # GET liste jobs │ │ └── sync-history/route.ts # GET
historique unifié (logs + jobs) │ └── internal/esport/ │ ├──
reconcile-history/route.ts # callback Edge │ └── resolve-predictions/route.ts #
callback Edge │ ├── lib/security/ │ └── verifyInternalSecret.ts # comparaison
constant-time du secret de callback │ ├── components/admin/esport/ │ ├──
SyncJobCard.tsx # carte progression job │ └── SyncJobEntityRow.tsx # ligne
entité + barres de cursor │ ├── lib/pandascore/ │ ├── sync-progress.ts # clés de
cursor + vue de progression (parité Deno testée) │ └── sync-history.ts #
normalisation logs + jobs → historique │ └── app/[locale]/admin/esport/sync/ └──
page.tsx # UI admin (polling SWR)

````

## Tables Supabase

### pandascore_sync_state (singleton)

| Colonne                     | Type        | Description                              |
| --------------------------- | ----------- | ---------------------------------------- |
| id                          | int (=1)    | Clé primaire fixe                        |
| last_incremental_at         | timestamptz | Cursor `since` pour Incidents API        |
| incremental_running_since   | timestamptz | Verrou (NULL = libre, sinon date d'acquisition) |
| updated_at                  | timestamptz | Pour audit                               |

### pandascore_sync_jobs (queue)

| Colonne         | Type         | Description                                    |
| --------------- | ------------ | ---------------------------------------------- |
| id              | uuid         | PK                                             |
| kind            | text         | `full` ou `entity`                             |
| entity          | text \| null | Si kind=entity : `teams|players|tournaments|matches` |
| game            | text \| null | Filtre videogame_title optionnel               |
| status          | text         | `pending|running|completed|failed|cancelled`   |
| cursor          | jsonb        | `{ teams: { page, done }, ... }`               |
| total_synced    | int          | Cumul sur tous les chunks                      |
| total_errors    | int          | Cumul sur tous les chunks                      |
| error_details   | jsonb        | Liste des erreurs par item (cap 50)            |
| started_at      | timestamptz  | Quand le 1er chunk a démarré                   |
| completed_at    | timestamptz  | Quand le dernier chunk a terminé               |
| last_chunk_at   | timestamptz  | Détection des jobs zombies                     |
| created_at      | timestamptz  | À l'insertion                                  |

### pandascore_sync_logs (audit)

Une ligne par run incrémental ; les full-syncs sont tracés uniquement dans
`pandascore_sync_jobs`.

Rétention (migration `20261227000005`, pg_cron quotidien) : logs de plus de
30 jours supprimés, jobs terminés (`completed`, `failed`, `cancelled`) de plus
de 30 jours supprimés. Les jobs `pending` / `running` ne sont jamais purgés.

### pandascore_retry_ids (file de reprise de l'incrémentale)

| Colonne       | Type        | Notes                                          |
| ------------- | ----------- | ---------------------------------------------- |
| entity_type   | text        | `team`, `player`, `tournament`, `match` (PK)   |
| pandascore_id | bigint      | Id PandaScore (PK)                             |
| attempts      | integer     | Échecs ; plus repris à partir de 10            |
| last_error    | text        | `sync failed` ou `capped` (au-delà du plafond) |
| updated_at    | timestamptz | Les plus anciens sont repris en premier        |

Service role uniquement (RLS sans policy, aucun grant client).

## Interface admin

Accessible via **Admin → Esport → Sync**. La page propose :

1. **Bouton "Sync incrémentale"** : déclenche un run immédiat (proxy vers
   l'Edge Function). Si le verrou est tenu (cron en cours ou clic récent),
   l'Edge Function répond `{ skipped: true }`.
2. **Bouton "Sync complète"** : insère un job. Refuse (409) s'il existe déjà
   un job non terminé.
3. **Carte de progression** : visible quand un job est `pending` ou `running`.
   Affiche pour chaque entité son cursor (page courante ou ✓ si done) +
   les compteurs cumulés. Rafraîchie toutes les 4 secondes.
4. **Historique des syncs** : historique unifié (`/api/admin/esport/sync-history`,
   runs incrémentaux + jobs full-sync), rechargé après chaque action et à la fin
   d'un job, avec dialog pour les erreurs détaillées.

## Dépannage

### Le cron ne tourne pas

- Vérifier dans le Dashboard Supabase → **Database → Cron** que le job
  `pandascore-incremental-5min` est bien actif.
- Logs : `Database → Cron → cliquer sur le job → Run history`.
- Logs Edge Function : `Functions → pandascore-incremental → Logs`.

### Un job full-sync est bloqué

- Si `status='running'` et `last_chunk_at` ancien (> 3 min), c'est un
  zombie (probablement un chunk tué par la limite de 150 s). Depuis les
  migrations `20261228000003` et `20261228000005`, le watchdog le repasse
  automatiquement en `pending` puis le relance depuis son cursor. Chaque chunk
  s'arrête de lui-même après 20 pages ou 30 s (`MAX_PAGES_PER_CHUNK`,
  `CHUNK_BUDGET_MS`) puis se relance, pour rester loin de cette limite :
  ```sql
  UPDATE pandascore_sync_jobs
  SET status = 'pending'
  WHERE status = 'running'
    AND last_chunk_at < now() - interval '3 minutes';
````

### Les callbacks Edge → Vercel échouent

- Vérifier que `EDGE_CALLBACK_SECRET` a la même valeur côté Vercel et dans les
  secrets Supabase (en-tête `x-edge-callback-secret`, sinon 401).
- Vérifier que `VERCEL_CALLBACK_BASE_URL` pointe bien sur l'URL prod accessible
  depuis l'extérieur.
- Les callbacks sont best-effort : un échec ne fait pas échouer la sync, mais
  les `esport_player_team_history` ou `esport_predictions` peuvent ne pas être à
  jour. Le prochain cron rattrapera.

### Sync incrémentale toujours `skipped: lock held`

Le verrou peut rester acquis si une invocation crash sans le release. Il est
auto-libéré après 6 minutes. Si le problème persiste :
`UPDATE pandascore_sync_state SET incremental_running_since = NULL WHERE id = 1;`
