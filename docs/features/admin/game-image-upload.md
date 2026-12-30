# Upload des images d'un jeu

## Description

Le formulaire admin d'un jeu (création, duplication, édition) permet de
téléverser la cover, l'image de fond, les captures d'écran et les illustrations,
en plus de la saisie d'une URL. Les fichiers vont dans le bucket Supabase
Storage public `game-images`, sous `games/<id du jeu>/`
(`<type>-<timestamp>-<aléa>.<ext>`, type = `cover`, `background`, `screenshot`
ou `artwork`).

## Accès

- `/admin/games/new` et `/admin/games/[id]/edit` → onglet **Images**.
- Bouton **Téléverser une image** sous la cover et sous l'image de fond
  (remplace l'URL).
- Bouton **Téléverser des images** dans les sections captures et illustrations
  (sélection multiple, une ligne ajoutée par fichier).

## Prérequis

- Rôle admin (`app_metadata.role`).
- Migration `20261228000001_game_images_bucket.sql` appliquée (création du
  bucket).

## Fonctionnement

1. Le navigateur redimensionne l'image en WebP (`GAME_IMAGE_RESIZE`,
   `src/types/upload.ts`) : cover 1056×1496 max, autres 1920×1920 max. Les GIF
   restent tels quels.
2. `POST /api/admin/games/[id]/images` (`{ kind, contentType, fileSize }`, 5 Mo
   max, limite `gameImageUpload`) renvoie une URL d'upload signée (service role)
   et l'URL publique.
3. Le fichier est envoyé directement au Storage, puis l'URL publique est écrite
   dans le champ.

À la création, le jeu n'existe pas encore : le formulaire tire son id à
l'ouverture (`crypto.randomUUID()`), téléverse sous `games/<cet id>/` et crée le
jeu avec cet id (`game.id` optionnel dans `createGameSchema`). Les images d'un
formulaire abandonné restent dans le bucket.
