# Webhooks IGDB

Système de réception et traitement des webhooks IGDB pour maintenir les données
du site synchronisées avec la base IGDB.

## Architecture

L'ensemble du flux webhook est hébergé sur **Supabase Edge Functions** ; Vercel
ne reçoit plus aucun trafic webhook. Cela évite la consommation massive de
l'enveloppe Vercel par les ~7 000 events IGDB quotidiens.

```
                 IGDB
                  │
                  │  POST /functions/v1/igdb-webhook
                  │      ?entity=games|characters|popularity_primitives
                  │      &method=create|update|delete
                  │  Header: X-Secret: $IGDB_WEBHOOK_SECRET
                  ▼
       ┌─────────────────────┐
       │  Edge Function      │  Valide + insère (status='received')
       │  igdb-webhook       │  Répond 200 < 1s
       └──────────┬──────────┘
                  │
                  ▼
       ┌─────────────────────┐
       │   Postgres table    │
       │ igdb_webhook_events │
       └──────────┬──────────┘
                  │  Database Webhook Supabase
                  │  (configuré dans le dashboard)
                  │  → INSERT/UPDATE déclenche
                  ▼
       ┌─────────────────────┐
       │  Edge Function      │  Router → handlers/
       │  igdb-processor     │   ├─ games-create.ts
       │                     │   ├─ games-update.ts
       │                     │   ├─ games-delete.ts
       │                     │   ├─ characters.ts
       │                     │   └─ popularity.ts
       └─────────────────────┘
```

L'admin Vercel garde uniquement :

- l'UI de consultation des events et registrations
- les routes API admin (listing, diff, apply manuel)
- la route registrations qui CRUD côté IGDB

L'**apply manuel** (depuis la page admin diff) délègue désormais à la fonction
`igdb-processor` avec `force=true` au lieu d'exécuter le diff applier
localement.

### Déduplication

`igdb-webhook` enregistre l'événement via la RPC `record_igdb_webhook_event`
(migration `20261227000008`). Si le même payload (même entité, méthode et id
IGDB, hash md5 du JSON identique) est déjà arrivé dans les 24 dernières heures,
la RPC renvoie l'événement existant sans INSERT : `igdb-processor` n'est pas
relancé. La réponse vaut `{ ok: true, eventId, duplicate: true }`, toujours en
200 pour qu'IGDB ne désactive pas le webhook.

## Comportement par type d'événement

| Événement | Games                                      | Characters     | Popularity primitives |
| --------- | ------------------------------------------ | -------------- | --------------------- |
| `create`  | Auto-import via GameImportService          | Log uniquement | Refresh popularity    |
| `update`  | Diff applier (politique de revue, voir ci-dessous) | Log uniquement | Refresh popularity    |
| `delete`  | Cascade delete                             | Log uniquement | Refresh popularity    |

### Mise à jour d'un jeu : politique de revue

Le payload d'un webhook `games` ne contient que des ids pour les sous-entités
(cover, genres, plateformes, entreprises, screenshots...). Le diff applier lit
donc le jeu complet via l'API IGDB, puis décide champ par champ
(`supabase/functions/_shared/webhook-review/`) :

| Cas                                            | Décision      | Effet                              |
| ---------------------------------------------- | ------------- | ---------------------------------- |
| IGDB n'envoie rien (clé absente, vide, appel API en échec) | `kept`        | Donnée locale conservée            |
| Même valeur                                    | `unchanged`   | Rien                               |
| Champ local vide, sans override admin          | `filled`      | Valeur IGDB écrite automatiquement |
| Ajout pur (IGDB garde tout l'existant et ajoute), sans override admin | `filled` | Valeur IGDB écrite automatiquement |
| Valeur locale existante retirée ou remplacée, ou override admin | `review`      | Rien n'est écrit, l'admin décide   |
| Champ coché « Écraser » par l'admin             | `overwritten` | Valeur IGDB écrite                 |

- S'il reste au moins un champ `review`, l'événement passe en `needs_review`
  (« À vérifier »), sinon en `processed`.
- Les 25 champs suivis (classifications d'âge comprises) sont toujours listés,
  ceux absents du payload en « Non envoyé ».
- La note IGDB (`igdb_rating`) est une statistique et les jeux similaires
  (`similar_games`) une simple information : ils sont rafraîchis sans revue.
- Le metascore n'est demandé à Metacritic que pour remplir un metascore vide.
- Le résultat par champ est stocké dans `igdb_webhook_events.field_diff` : la
  page diff affiche ce que le processor a décidé. Les événements antérieurs
  (sans `field_diff`) gardent le calcul depuis le payload.
- Sur la page diff, « Garder les valeurs locales » ou « Écraser les champs
  sélectionnés » relance le processor en `force=true` et clôt la revue
  (`processed`).
- La liste admin est triée par `list_priority` (colonne générée) puis par date :
  « À vérifier », puis « À importer » (jeu absent de la base), puis le reste.
  Un événement change de groupe dès que son statut ou son lien au jeu change.
- Les événements `needs_review` ne sont pas purgés par la rétention de 7 jours.

### Rafraîchissement des fiches jeu (ISR)

Les fiches `/[locale]/games/[slug]` se régénèrent toutes les heures. Pour qu'un
changement IGDB soit visible tout de suite, `igdb-processor` appelle
`POST /api/internal/revalidate-games` (`{ slugs }`, en-tête
`x-edge-callback-secret`) :

- après un `update` (ou un `create` sur un jeu existant) qui a écrit au moins un
  champ ;
- après un `delete` réussi (le slug est lu avant la suppression).

Les événements `popularity_primitives` ne déclenchent pas de revalidation : ils
sont fréquents et la popularité ne s'affiche pas sur la fiche, chaque
revalidation coûterait des ISR Writes pour rien. Un appel qui échoue est
seulement journalisé : la revalidation horaire rattrape.

Secrets Supabase requis (déjà utilisés par les fonctions PandaScore) :
`VERCEL_CALLBACK_BASE_URL` et `EDGE_CALLBACK_SECRET` ; ce dernier doit valoir la
même chose côté Vercel.

## Structure du code

### Côté Supabase (Deno)

```
supabase/functions/
├── _shared/                              # Code partagé Edge Functions
│   ├── logger.ts                         # JSON logger
│   ├── supabase-admin.ts                 # Client service-role
│   ├── untyped-table.ts                  # Helper table sans types générés
│   ├── igdb-types.ts                     # Types IGDB + constantes
│   ├── igdb-service.ts                   # Client API IGDB
│   ├── metacritic-service.ts             # Scraper Metacritic best-effort
│   ├── dlc-extension-utils.ts            # Helpers DLC/extensions
│   ├── webhook-diff-applier.ts           # Diff applier (respect overrides)
│   ├── game-import-service.ts            # Orchestrateur d'import
│   └── game-import/                      # Sous-modules d'import
│       ├── transform.ts
│       ├── entities.ts
│       ├── media.ts
│       ├── languages.ts
│       ├── age-ratings.ts
│       ├── extras.ts
│       ├── playtime.ts
│       └── popularity.ts
├── igdb-webhook/                         # Receiver
│   └── index.ts
└── igdb-processor/                       # Router + handlers
    ├── index.ts
    ├── lib/
    │   ├── event-status.ts
    │   └── resolve-entity.ts
    └── handlers/
        ├── games-create.ts
        ├── games-update.ts
        ├── games-delete.ts
        ├── characters.ts
        └── popularity.ts
```

### Côté Vercel (Next.js)

```
src/
├── app/api/admin/webhooks/
│   ├── events/route.ts                          # Listing
│   ├── events/[eventId]/diff/route.ts           # Diff vs DB
│   ├── events/[eventId]/apply/route.ts          # Délègue à igdb-processor
│   ├── events/link/route.ts                     # Link manuel event ↔ game
│   ├── events/not-imported-ids/route.ts
│   ├── registrations/route.ts                   # GET/POST IGDB webhooks
│   └── registrations/[id]/route.ts              # DELETE
├── app/api/webhooks/igdb/route.ts               # Kill switch 410 Gone
├── components/admin/webhooks/                   # UI admin
└── app/[locale]/admin/webhooks/page.tsx         # Page admin
```

⚠️ Les services Next.js `igdbService`, `gameImportService` et
`metacriticService` restent utilisés par d'autres routes admin (global-sync,
bulk-import, sync individuel d'un jeu, etc.). Le code Edge Function est une
copie portée en Deno qui vit en parallèle. Les anciens `igdbWebhookService` et
`webhookDiffApplier` côté Next.js ont été supprimés : seule la version Deno
(`supabase/functions/_shared/webhook-diff-applier.ts`) applique les diffs.

## Différences entre la version Edge et la version Vercel

| Comportement                 | Vercel (avant)              | Edge Function (après)        |
| ---------------------------- | --------------------------- | ---------------------------- |
| Réception webhook IGDB       | `/api/webhooks/igdb`        | `/functions/v1/igdb-webhook` |
| Insertion + traitement       | Synchrone dans la même req. | Insert puis Database Webhook |
| Couleurs des covers (Jimp)   | Extraites à l'import        | **Non** (best-effort skip)   |
| Retour `GameDetails` complet | Oui (refetch via API)       | Non (juste {gameId, slug})   |
| Apply manuel admin           | Code local                  | Délègue à `igdb-processor`   |

Les couleurs (`background_color`, `accent_color`, `label_color`, `text_color`)
sont volontairement non extraites côté Edge Function pour éviter de charger Jimp
(lib lourde) à chaque cold start. Les jeux auto-importés via webhook ont ces
colonnes à `null` ; un admin peut les regénérer plus tard via les outils de
bulk-import côté Vercel.

## Configuration

### Variables d'environnement

#### Côté Vercel (Next.js)

```env
# IGDB API credentials (utilisés aussi par les autres routes admin)
IGDB_CLIENT_ID=...
IGDB_CLIENT_SECRET=...

# Secret partagé avec IGDB pour valider l'origine des webhooks
IGDB_WEBHOOK_SECRET=...

# Pour construire l'URL de l'Edge Function lors de l'enregistrement
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=...   # utilisé par la route apply pour invoquer l'Edge Function
```

#### Côté Supabase Edge Functions

À configurer via le dashboard Supabase ou la CLI :

```bash
supabase secrets set IGDB_WEBHOOK_SECRET=...
supabase secrets set IGDB_CLIENT_ID=...
supabase secrets set IGDB_CLIENT_SECRET=...
# SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont injectées automatiquement
```

### Déclenchement du processor (trigger Postgres)

Le trigger `igdb_webhook_event_to_processor` (migrations `20261020000001` puis
`20261227000001`) appelle `igdb-processor` via `public.invoke_edge_function`
(`pg_net`, URL et service role key lues dans Supabase Vault : secrets
`project_url` et `service_role_key`). Il remplace l'ancien Database Webhook du
dashboard, qui portait le même nom.

- **AFTER INSERT uniquement** : seul un nouvel événement est traité
  automatiquement. Les UPDATE (liaison `game_id`, passage en `needs_review`)
  ne relancent plus le processor, ce qui supprimait une
  boucle infinie d'invocations.
- **Claim atomique** : en mode automatique, le processor passe l'événement de
  `received` à `processing` (`.eq("status", "received")`). Si aucune ligne n'est
  modifiée (doublon, déjà traité), il répond 200 sans rien faire.
- **Apply manuel** : la route admin envoie `force=true` et contourne le claim,
  ce qui permet de retraiter un événement `needs_review` ou `failed`.
- Un événement à vérifier reste `needs_review` jusqu'à la décision de l'admin.

Le body envoyé par le trigger a la forme :

```json
{ "record": { "id": "..." } }
```

Le router `igdb-processor/index.ts` lit `body.record.id` (en plus de
`body.eventId` envoyé par la route admin Vercel pour l'apply manuel).

## Déploiement

```bash
# 1. Déployer les Edge Functions
supabase functions deploy igdb-webhook
supabase functions deploy igdb-processor

# 2. Définir les secrets
supabase secrets set IGDB_WEBHOOK_SECRET=... \
                     IGDB_CLIENT_ID=... \
                     IGDB_CLIENT_SECRET=...

# 3. Appliquer les migrations (cleanup d'éventuels triggers legacy)
supabase db push

# 4. Configurer le Database Webhook via l'UI (cf. ci-dessus)

# 5. Re-créer les registrations IGDB côté Vercel
#    Admin > IGDB > Webhooks > Gestion :
#    - Supprimer les anciens webhooks (ils pointent vers Vercel)
#    - Créer les nouveaux (ils pointeront vers l'Edge Function)
```

## Endpoint de réception (rappel)

```
POST https://<project-ref>.supabase.co/functions/v1/igdb-webhook
  ?entity={games|characters|popularity_primitives}
  &method={create|update|delete}

Headers:
  X-Secret: <IGDB_WEBHOOK_SECRET>

Body: JSON de l'entité IGDB (non expandée)
```

- Doit répondre 200 en < 15 secondes
- Après 5 échecs consécutifs, IGDB désactive le webhook

## Table `igdb_webhook_events`

Colonnes principales :

| Colonne       | Type        | Description                                                |
| ------------- | ----------- | ---------------------------------------------------------- |
| id            | uuid PK     | Identifiant unique                                         |
| event_type    | text        | `create`, `update`, `delete`                               |
| entity_type   | text        | `games`, `characters`, `popularity_primitives`             |
| igdb_id       | bigint      | ID IGDB de l'entité                                        |
| game_id       | uuid FK     | Lien vers `games` si applicable                            |
| character_id  | uuid FK     | Lien vers `characters` si applicable                       |
| payload       | jsonb       | Body brut reçu d'IGDB                                      |
| status        | text        | `received`, `processing`, `processed`, `needs_review`, `failed`, `ignored` |
| field_diff    | jsonb       | Décision par champ d'un `update` (page diff admin)          |
| error_message | text        | Détails en cas d'échec                                     |
| processed_at  | timestamptz | Date de traitement                                         |
| created_at    | timestamptz | Date de réception                                          |

## Interface admin

Accessible via **Admin > IGDB > Webhooks**, inchangée par rapport à l'ancienne
architecture. Trois onglets :

1. **Événements Jeux** — historique filtrable des events sur les jeux
2. **Événements Personnages** — idem pour les personnages
3. **Gestion des webhooks** — enregistrer/supprimer des webhooks auprès d'IGDB ;
   les nouvelles registrations pointent automatiquement vers l'Edge Function

La liste se rafraîchit toutes les 10 secondes (SWR) tant qu'un événement affiché
est `processing` ou `received` depuis moins de 2 minutes, sinon pas de polling.

## Dépannage

### Aucun event ne se traite (status reste à `received`)

Vérifier que :

- Le Database Webhook est bien configuré dans **Database → Webhooks**
- L'Edge Function `igdb-processor` est déployée et accessible
- Les logs du Database Webhook (Database → Webhooks → cliquer sur le hook)
- Les logs de l'Edge Function dans le dashboard Supabase

### IGDB renvoie 401 lors de l'enregistrement d'un webhook

Vérifier `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` côté Vercel et que le token
Twitch n'est pas en cache stale (la route `POST registrations` appelle
`IGDBService.clearTokenCache()` avant l'enregistrement).

### Un event reste en `failed`

Consulter le `error_message` dans la table. Causes fréquentes :

- IGDB renvoie un payload incomplet (sub-entity non expandée) → réessayer
- Conflit FK (genre/company/platform supprimés en local) → corriger en DB
- L'admin peut relancer via la page diff (force=true)

### Erreur `42501: permission denied to set parameter "app.settings.*"`

C'est l'erreur qui a fait basculer du trigger Postgres custom vers les Database
Webhooks UI. Si tu rencontres cette erreur, c'est que tu essaies d'appliquer une
vieille version de la migration
`20260508000002_igdb_webhook_processor_trigger.sql`. La version actuelle de
cette migration est un simple cleanup (DROP IF EXISTS) qui n'a pas besoin de
droits superuser.
