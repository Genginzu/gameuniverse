# Exécution des tests (bun test)

## Description

Les tests unitaires et d'intégration tournent avec `bun test` (Bun 1.5+). Ils
sont écrits avec l'API Vitest et importent depuis `"vitest"`, un module fourni
par Bun : le paquet `vitest` n'est pas installé. Les tests E2E restent sur
Playwright.

`bun test` ne sait pas choisir l'environnement selon l'extension. Le script
`scripts/dev/run-tests.ts` lance donc deux passes :

| Passe  | Fichiers                                                                 | Environnement | Workers |
| ------ | ------------------------------------------------------------------------ | ------------- | ------- |
| `node` | `src/**/__tests__/*.test.ts`, `scripts/__tests__/`, `test/integration/`, `test/scripts/` | node          | 8 max   |
| `dom`  | `src/**/__tests__/*.test.tsx`, `test/integration/**/*.test.tsx`          | jsdom + preload `test/setup-dom.ts` | 16 max |

Les deux passes utilisent `--isolate=modules` : modules, mocks et DOM neufs
pour chaque fichier, objet global partagé. C'est le réglage le plus rapide qui
garde les tests isolés (`--no-isolate` fait fuir le DOM entre fichiers). Les
tests node sont limités par les lectures disque : au-delà de 8 workers, ils
ralentissent.

## Accès

| Commande                         | Effet                                               |
| -------------------------------- | --------------------------------------------------- |
| `bun run test`                   | Suite complète (environ 1 min 30 en local)          |
| `bun run test <filtres...>`      | Fichiers dont le chemin contient le filtre ou correspond au glob |
| `bun run test --changed`         | Fichiers touchés par les modifications non commitées |
| `bun run test --shard=1/4`       | Une tranche de chaque passe (CI)                    |
| `bun run test:coverage`          | Couverture dans `coverage/node` et `coverage/dom`   |
| `bun run test:watch <filtres>`   | Mode watch, filtres limités à une seule passe       |

Les options inconnues du script sont transmises telles quelles à `bun test`
(`-t`, `--timeout`, `--update-snapshots`…).

## Prérequis

- Bun 1.5.x (`.bun-version`).
- `@types/bun` 1.5+ : `bun-vitest.d.ts` charge `bun-types/vitest` pour typer le
  module `"vitest"`.
- `bunfig.toml` : `[test] globals = "vitest"` (globals `describe`, `it`,
  `expect`, `vi` comme avant).

## Utilisation

- Ne pas lancer `bun test` directement : les `.test.tsx` tourneraient sans
  jsdom ni preload.
- Les différences de comportement avec Vitest (assertions async à `await`,
  `beforeEach` à corps d'expression, portée de `vi.mock()`) sont listées dans
  `.agents/steering/testing.md`.
- La sortie console des tests n'est plus masquée (Vitest utilisait
  `onConsoleLog: () => false`).
