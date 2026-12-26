# Images : loaders & quota Vercel

## Description

Toutes les images passent par `AppImage` (`src/components/ui/app-image.tsx`), un
remplaçant de `next/image`. Il choisit, selon l'hôte, la voie la moins coûteuse
qui livre quand même une image à la bonne taille.

**L'optimiseur Vercel (`/_next/image`) n'est plus utilisé.** Sur le plan Hobby,
son quota (5 000 transformations / mois) a été épuisé par des robots, et
l'optimiseur répond alors `402` : les images restent vides. Une image est donc
redimensionnée par le CDN de sa source quand c'est possible, sinon servie telle
quelle.

| Stratégie     | Hôtes                                                        | Traitement                                    |
| ------------- | ------------------------------------------------------------ | --------------------------------------------- |
| `igdb`        | `images.igdb.com` (avec preset `t_*`)                        | Réécrit le preset `t_{size}` selon la largeur |
| `unsplash`    | `images.unsplash.com`                                        | Params CDN `w`, `q`, `auto=format`            |
| `wikimedia`   | `upload.wikimedia.org` (jpg, png, gif, webp, svg)            | Vignette Wikimedia à une largeur standard     |
| `local`       | Assets locaux avec copies pré-dimensionnées (`home-hero`)    | Copie `{nom}-{largeur}` la plus proche        |
| `passthrough` | Tout le reste : assets locaux, uploads Supabase, PandaScore… | `unoptimized` : servi tel quel, garder petit  |

Politique et loaders : `src/lib/utils/imageLoader.ts` et
`src/lib/utils/wikimediaImage.ts`.

## Verrou côté configuration

`next.config.js` déclare `images.remotePatterns: []` et `localPatterns: []`.
`/_next/image` refuse donc toute URL (400), y compris les anciennes URL de
`srcset` que les robots rejouent. Les images `unoptimized` et celles qui ont un
`loader` ne sont pas concernées par ces listes.

Conséquence : une image rendue par `next/image` sans `loader` ni `unoptimized`
s'affiche cassée. Toujours passer par `AppImage`.

## Presets IGDB

Le loader garde la famille du preset stocké (le cadrage ne change pas) et prend
le plus petit preset couvrant la largeur demandée (DPR déjà inclus par Next) :

- Jaquettes (`cover_*`) : `cover_small` → `cover_small_2x` → `cover_big` →
  `cover_big_2x` → `1080p`.
- Médias (`screenshot_*`, `720p`, `1080p`, `original`) : `screenshot_med` →
  `screenshot_big` → `720p` → `1080p`. Les presets `screenshot_*` recadrent en
  16:9 centré.
- Logos (`logo_med*`) et vignettes (`thumb*`, `micro*`).

Le paramètre `?w=` ajouté par le loader est ignoré par le CDN IGDB. Il évite
l'avertissement Next « loader does not implement width » quand le preset choisi
est déjà celui stocké, et vaut la largeur du preset (une seule URL par preset,
donc un seul cache). Une URL IGDB sans preset `t_*` est servie telle quelle.

## Vignettes Wikimedia

Wikimedia ne génère ses vignettes qu'à des largeurs standard. Le loader prend la
première largeur couvrant la demande parmi 120, 250, 330, 500, 960, 1280 et 1920
px, et réécrit l'URL en
`/wikipedia/<projet>/thumb/<h>/<hh>/<fichier>/<largeur>px-<fichier>`. Un SVG est
rastérisé en PNG (suffixe `.png`). Une largeur supérieure à l'original reste
servie (200).

## Assets locaux pré-dimensionnés

`src/lib/utils/localImageVariants.ts` liste les images locales livrées avec des
copies `{nom}-{largeur}.{ext}` (ex. `home-hero-640.webp`, `home-hero-1080.webp`,
l'original faisant 1536 px). La stratégie `local` sert la plus petite copie qui
couvre la largeur demandée. Régénérer les copies si l'original change.

## Image « jaquette indisponible »

- `public/assets/no-cover.png` est le master (1024×1536), retouché par
  `bun scripts/dev/recolor-no-cover.ts`, qui régénère aussi
  `public/assets/no-cover.webp` (600 px, ~100 Ko).
- `DEFAULT_GAME_COVER` pointe sur le WebP.
- La base stocke encore `/assets/no-cover.png` pour certains jeux et personnages
  : une réécriture `beforeFiles` de `next.config.js` sert le WebP pour cette
  URL.

## Utilisation

```tsx
import { AppImage } from "@/components/ui/app-image";

<AppImage
  src={game.coverUrl}
  alt={game.title}
  fill
  sizes="(min-width: 1024px) 20vw, 50vw"
/>;
```

- Toujours fournir `sizes` sur une image `fill` : sans lui, le srcset cible
  `100vw` et une jaquette serait téléchargée en `1080p`.
- `unoptimized` ou `loader` explicites sont respectés tels quels.
- Importer `next/image` directement est bloqué par `bun lint`
  (`no-restricted-imports`), sauf dans `app-image.tsx`.
- Un nouvel hôte capable de redimensionner (paramètres d'URL ou presets) mérite
  un loader dans `imageLoader.ts`. Sinon il est servi tel quel : redimensionner
  les fichiers à l'upload.

## Uploads Supabase

Les uploads sont servis tels quels : ils sont donc dimensionnés dans le
navigateur avant l'envoi.

| Contexte                             | Traitement                                         | Sortie                        |
| ------------------------------------ | -------------------------------------------------- | ----------------------------- |
| Avatar, bannière, groupe, communauté | Recadrage `CropEditor` → `cropCanvas`              | `OUTPUT_DIMENSIONS`, WebP 0,9 |
| Image de post                        | `resizeImageFile` (`src/lib/utils/resizeImage.ts`) | 1280 px max, WebP 0,85        |

- Une image de post n'est jamais agrandie. Un GIF reste tel quel (animation).
- Le fichier d'origine est gardé si le ré-encodage n'est pas plus léger.
- La limite de 5 Mo s'applique au fichier redimensionné : une photo de téléphone
  plus lourde passe si sa version réduite tient dans la limite.
- Sans encodeur WebP (anciens Safari), le navigateur produit du JPEG
  (`resizeImageFile`) ou du PNG (`cropCanvas`) ; le `Content-Type` envoyé suit
  le fichier réellement produit.
- Les fichiers envoyés avant ce changement se retraitent avec
  `bun scripts/db/resize-post-images.ts` (aperçu) puis `--apply` (réécriture sur
  place, même chemin, en WebP 1280 px ; `SUPABASE_SERVICE_ROLE_KEY` requis).

## Pourquoi un wrapper et pas `images.loaderFile`

Une fonction `loader` ne peut pas être passée depuis un Server Component : le
wrapper client la résout lui-même, par hôte.

## Robots

Les robots qui collectent des données d'entraînement IA (`meta-externalagent`,
GPTBot, ClaudeBot, CCBot, Bytespider…) sont exclus par `src/app/robots.ts` et
bloqués par la règle de firewall Vercel « Block AI training crawlers ». Les
robots de recherche IA et d'aperçu de liens (OAI-SearchBot, PerplexityBot,
meta-webindexer, facebookexternalhit) restent autorisés.
