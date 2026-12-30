# Dupliquer un jeu

## Description

Crée un jeu à partir des données d'un jeu existant, pris dans la base
GameUniverse ou sur IGDB. Le formulaire de création est pré-rempli ; l'admin
modifie ce qui change (au moins le titre) puis crée le jeu normalement. Rien
n'est écrit avant la validation du formulaire, et le nouveau jeu n'est pas lié à
IGDB (pas d'`igdb_id`).

## Accès

- `/admin/games` → bouton **Dupliquer** à côté de **Nouveau jeu**.
- La modale cherche à la fois dans la base et sur IGDB (`/api/search/hybrid`,
  via `useAdminGameSearch`). Les jeux IGDB déjà importés n'apparaissent qu'une
  fois, côté base.
- Le choix ouvre `/admin/games/new?duplicate=<uuid>` (jeu de la base) ou
  `/admin/games/new?igdb=<id>` (jeu IGDB).

## Prérequis

- Rôle admin (`app_metadata.role`).
- Pour la source IGDB : `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET`.

## Utilisation

- **Depuis la base** : toutes les données du jeu sont copiées (traductions,
  médias, genres, entreprises, plateformes, langues, classifications, versions,
  prix, musique, métadonnées). Le slug est vidé : il est regénéré à partir du
  titre à l'enregistrement.
- **Depuis IGDB** : `GET /api/admin/games/igdb-prefill/[igdbId]`
  (`buildIgdbPrefill`) construit les données du formulaire sans rien importer :
  titre, résumé et histoire (en anglais), date de sortie, cover, fond, captures,
  artworks, vidéos, couleurs extraites de la cover, sites web, modes multijoueur
  et note IGDB. Les genres, entreprises, plateformes, langues et métadonnées
  (thèmes, modes, perspectives, franchises, séries, moteurs, mots-clés) ne sont
  repris que s'ils existent déjà en base. Les classifications d'âge, versions,
  prix et durées restent à saisir.
- Un bandeau rappelle la source en haut du formulaire.
- Un titre identique à un jeu existant produit le même slug : la création échoue
  avec « Un jeu avec ce slug existe déjà ».

La création (`POST /api/admin/games`) enregistre aussi les classifications
d'âge, versions, langues, plateformes et métadonnées saisies dans le formulaire.
