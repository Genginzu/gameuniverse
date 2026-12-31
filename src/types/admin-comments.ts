// Types pour l'administration des commentaires sur les personnages

/** Commentaire tel qu'affiché dans la liste admin */
export interface AdminComment {
  id: string;
  contentExcerpt: string;
  createdAt: string;
  updatedAt: string;
  playerName: string | null;
  characterName: string;
  characterId: string;
}

/** Commentaire complet pour le formulaire d'édition admin */
export interface AdminCommentDetail {
  id: string;
  /** NULL once the author deleted their account. */
  userId: string | null;
  characterId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  playerName: string | null;
  characterName: string;
}
