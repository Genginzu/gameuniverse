# Verrous de jobs admin

## Description

Verrou nommé avec expiration, stocké dans Postgres (migration
`20261227000002_job_locks.sql`), pour qu'un seul runner traite un lot admin à la
fois. Sans lui, deux onglets ou deux admins lançant la même synchro prenaient
les mêmes lignes et payaient IGDB deux fois.

- Table `job_locks` (`name`, `token`, `expires_at`), service role uniquement.
- `try_acquire_job_lock(p_name, p_ttl_seconds)` : renvoie un token, ou `NULL`
  tant qu'un autre détenteur a un verrou non expiré. Un verrou expiré est
  repris.
- `release_job_lock(p_name, p_token)` : libère seulement pour son détenteur.
- TTL par défaut : 330 s (`maxDuration` 300 s + marge), pour qu'une lambda tuée
  sans libérer ne bloque pas longtemps.

## Utilisation

```ts
export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:artworks", async () =>
    phaseResponse(await syncArtworksBatch(db))
  )
);
```

- `withJobLock` (`src/lib/api/withJobLock.ts`) répond 409
  `{ error, code: "conflict", lock }` si le verrou est pris.
- Réponse JSON : libéré dès que le handler a répondu.
- Réponse SSE (`text/event-stream`) : libéré à la fin du flux, sur erreur ou
  quand le client se déconnecte.
- Erreur base de données : le verrou **laisse passer** (fail-open) et
  journalise.

## Verrous en place

| Nom                           | Routes                                        |
| ----------------------------- | --------------------------------------------- |
| `global-sync:<phase>`         | `POST /api/admin/global-sync/<phase>` (13)    |
| `bulk-import:games`           | `POST /api/admin/bulk-import/sync`            |
| `bulk-import:games-metascore` | `POST /api/admin/bulk-import/sync-metascore`  |
| `bulk-import:characters`      | `POST /api/admin/bulk-import-characters/sync` |

Les syncs esport gardent leurs verrous propres (`pandascore_acquire_lock`, job
full-sync unique).
