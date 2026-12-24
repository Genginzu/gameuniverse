---
inclusion: always
---

# Tests : Vitest uniquement

## Règle

Le projet utilise **Vitest** comme unique framework de test. Ne **jamais**
utiliser `bun:test`.

## Imports

```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
```

Pour les tests de composants/hooks :

```typescript
import { render, screen, fireEvent } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
```

## Mocking

| API          | Usage                   |
| ------------ | ----------------------- |
| `vi.fn()`    | Créer une fonction mock |
| `vi.spyOn()` | Espionner une méthode   |
| `vi.mock()`  | Mocker un module entier |

## Structure des tests

Les tests unitaires sont **co-localisés** dans `src/**/__tests__/` à côté du
code source (`foo.ts` → `__tests__/foo.test.ts`). Les tests d'intégration et E2E
restent centralisés dans `test/`.

```
src/
├── hooks/
│   └── __tests__/           # Tests hooks (co-localisés)
├── lib/
│   ├── services/
│   │   └── __tests__/       # Tests services
│   └── utils/
│       └── __tests__/       # Tests utilitaires
├── components/
│   └── __tests__/           # Tests composants
├── app/api/
│   └── __tests__/           # Tests routes API
└── test-helpers/            # Helpers partagés (ex: swr-wrapper)

test/
├── integration/            # Tests d'intégration
├── scripts/                # Tests de scripts igdb-import
├── e2e/                    # Tests E2E (Playwright)
└── setup-vitest.ts         # Setup Vitest (jsdom, mocks Next)
```

## Nommage des fichiers

- Tests classiques : `*.test.ts` (environnement node) ou `*.test.tsx`
  (environnement jsdom)
- ✅ Tout test qui fait un rendu React ou utilise `renderHook` **doit** être en
  `.test.tsx` : l'extension sélectionne le projet Vitest (`dom` vs `node`)
- ❌ Ne **jamais** réimplémenter la logique de production dans un test («
  simulated handlers », copies de helpers) : importer le vrai code, ou extraire
  le helper dans `src/lib/utils/` pour le partager
- Tests property-based : `*.property.test.ts`

## Chemins d'import

- Utiliser les alias (`@/lib/utils`) — résolus par vitest.config.mts

## Isolation

Vitest isole chaque fichier de test dans son propre scope. Les `vi.mock()` ne
fuient pas entre fichiers. Pas besoin de dossier `test/isolated/`.

- ✅ `vi.mock()` est automatiquement scopé au fichier
- ✅ Les modifications de `globalThis.fetch` dans `beforeEach`/`afterEach` sont
  sûres en parallèle
- ❌ Ne **jamais** recréer de dossier `test/isolated/`

## Exécution des tests

### Stratégie : tests ciblés (pas de suite complète)

La suite complète (`bun run test:all`) dure **10+ minutes**. Ne **jamais** la
lancer pendant le développement. Lancer uniquement les tests liés aux fichiers
modifiés.

#### Correspondance fichier source → fichier test

| Fichier source modifié              | Tests à lancer                                              |
| ----------------------------------- | ----------------------------------------------------------- |
| `src/components/games/GameCard.tsx` | `bunx vitest run src/components/games/__tests__/`           |
| `src/hooks/useGameForm.ts`          | `bunx vitest run src/hooks/__tests__/useGameForm.test.ts`   |
| `src/lib/services/playerService.ts` | `bunx vitest run src/lib/services/__tests__/playerService*` |
| `src/lib/utils/slug-utils.ts`       | `bunx vitest run src/lib/utils/__tests__/slug*`             |
| `src/app/api/admin/games/route.ts`  | `bunx vitest run src/app/api/admin/__tests__/`              |

#### Règles d'exécution

- ✅ Lancer `bunx vitest run src/<domain>/__tests__/` pour les fichiers modifiés
- ✅ Si plusieurs domaines sont touchés, lancer plusieurs commandes ciblées
- ✅ Utiliser `bunx vitest run src/` (tous les tests co-localisés) uniquement si
  les modifications sont transversales (ex : utilitaire partagé, type global)
- ✅ `bun run test:all` uniquement si l'utilisateur le demande explicitement
- ❌ Ne **jamais** lancer `bun run test:all` automatiquement
- ❌ Ne **jamais** ajouter de redirection à une commande de test (`2>&1`,
  `> fichier`, `| tee`, etc.)

```bash
# ✅ Tests ciblés (préféré)
bunx vitest run src/components/games/__tests__/
bunx vitest run src/hooks/__tests__/useGameForm.test.ts
bunx vitest run src/lib/services/__tests__/playerService*

# ✅ Tous les tests co-localisés (si modifications transversales)
bunx vitest run src/

# ✅ Suite complète (uniquement sur demande explicite de l'utilisateur)
bun run test:all

# Mode watch
bun run test:ui
```

## Maintenance des tests

### Supprimer les tests obsolètes

Avant d'exécuter les tests, **toujours** vérifier et supprimer les anciens tests
qui ne correspondent plus à du code existant. Un test obsolète est :

- ❌ Un test qui cible un fichier source supprimé ou déplacé
- ❌ Un test qui couvre une fonction/méthode/composant supprimé
- ❌ Un test qui valide un comportement abandonné (feature retirée, API changée)
- ❌ Un test commenté ou systématiquement skip (`it.skip`, `describe.skip`) sans
  raison documentée

### Quand supprimer

- ✅ **Avant** de lancer `bun run test:all` ou les tests ciblés au moment de la
  validation finale
- ✅ Lors d'un refactoring : si le code source est supprimé/renommé, le test
  associé doit être supprimé/renommé en même temps
- ✅ Lors d'une suppression de feature : retirer les tests de la feature retirée
  dans le même commit que la feature

### Procédure

1. Identifier le fichier source modifié/supprimé
2. Trouver les fichiers de test correspondants (`src/**/__tests__/...`,
   `test/integration/...`)
3. Si la cible n'existe plus, **supprimer** le fichier de test entier
4. Si seules certaines fonctions ont disparu, **supprimer** uniquement les
   `it()` / `describe()` correspondants
5. Vérifier qu'aucun mock/fixture orphelin ne reste dans `test/` après la
   suppression
6. Lancer les tests ciblés pour confirmer qu'aucune régression n'a été
   introduite

### Règles

- ✅ Ne **jamais** laisser un test qui ne compile pas ou qui échoue parce que le
  code testé n'existe plus — supprimer le test
- ✅ Ne **jamais** « commenter » un test pour le faire passer — le supprimer ou
  le corriger
- ❌ Ne **jamais** garder un `it.skip` sans commentaire expliquant la raison et
  un TODO daté pour le réactiver
- ❌ Ne **jamais** push des tests qui référencent des chemins ou symboles
  inexistants

## Patterns interdits

- ❌ Importer depuis `bun:test`
- ❌ Utiliser `mock()` ou `spyOn()` de `bun:test`
- ❌ Utiliser `mock.module()` — utiliser `vi.mock()` à la place
- ❌ Créer des tests en dehors de `src/**/__tests__/` (unit) ou `test/`
  (integration/e2e)
- ❌ Utiliser l'extension `.vitest.ts` / `.vitest.tsx`
- ❌ Ajouter des redirections aux commandes de test
