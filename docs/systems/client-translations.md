# Traductions envoyées au client par section

## Description

Le dictionnaire `fr.json` complet pèse ~190 Ko. Il était sérialisé dans chaque
page (HTML + payload RSC), soit ~77 % du poids d'une fiche jeu, et pilotait les
quotas Vercel ISR Writes et Fast Origin Transfer.

Chaque section de `src/app/[locale]/` n'envoie plus au navigateur que les
namespaces que ses composants client utilisent :

- `src/app/[locale]/layout.tsx` : scope `root` (composants du layout :
  bannière cookies, gestion d'erreurs auth, `error.tsx`, `not-found.tsx`).
- `src/app/[locale]/<section>/layout.tsx` : `createScopedLayout("<section>")`,
  un `NextIntlClientProvider` imbriqué qui remplace les messages du parent.
- `src/app/[locale]/page.tsx` (accueil) : scope `home`, posé dans la page.
- `src/app/[locale]/admin/layout.tsx` : scope `admin`, posé après le contrôle
  d'accès. Calculé comme les autres sections (~91 Ko au lieu des ~180 Ko du
  dictionnaire complet, sérialisés deux fois : HTML + RSC).

Les composants serveur (`getTranslations`, `useTranslations` sans
`"use client"`) lisent toujours le dictionnaire complet côté serveur.

## Fichiers

| Fichier                                         | Rôle                                                   |
| ----------------------------------------------- | ------------------------------------------------------ |
| `src/i18n/client-namespaces.ts`                 | Carte scope → namespaces (générée, ne pas éditer)      |
| `src/i18n/client-messages.ts`                   | `pickClientMessages(messages, scope)`                  |
| `src/components/providers/ScopedIntlProvider.tsx` | Provider scoppé + `createScopedLayout(scope)`        |
| `scripts/dev/i18n-client-namespaces.ts`         | Analyse du graphe d'imports, génère la carte           |
| `src/i18n/__tests__/client-namespaces.test.ts`  | Échoue si une section utilise un namespace non envoyé  |

## Utilisation

Après avoir ajouté un `useTranslations("…")`, un `translationNamespace` ou une
nouvelle section de route :

```bash
bun scripts/dev/i18n-client-namespaces.ts --write
```

Le script part des fichiers de route de chaque section (`page`, `layout`,
`loading`, `error`, `not-found`), suit les imports `@/…` et relatifs, et
collecte :

- les namespaces littéraux de `useTranslations("ns")` (niveau racine du
  namespace) ;
- les `translationNamespace: "ns"` / `translationNamespace="ns"` ;
- pour `useTranslations()` sans argument, les clés littérales `"ns.clé"`.

`common` et `errors` sont toujours inclus.

Une nouvelle section de route doit aussi recevoir son `layout.tsx` :

```tsx
import { createScopedLayout } from "@/components/providers/ScopedIntlProvider";

export default createScopedLayout("ma-section");
```

## Limites

- Un namespace calculé à l'exécution (`useTranslations(variable)`) n'est pas
  détecté : passer par `translationNamespace` littéral, ou ajouter le namespace
  via une clé littérale.
- Un oubli affiche la clé brute (`namespace.cle`) et une erreur
  `MISSING_MESSAGE` dans la console.
