export interface EsportTeam {
  id: string;
  pandascore_id: number | null;
  name: string;
  slug: string;
  acronym: string | null;
  image_url: string | null;
  location: string | null;
  game: string;
  created_at: string;
  updated_at: string;
}

export type EsportTeamFormResult = "win" | "loss" | "draw";

export interface EsportTeamRosterPreview {
  id: number;
  name: string;
  imageUrl: string | null;
}

/** Card payload of the public esport teams listing. */
export interface EsportTeamListItem {
  id: number;
  name: string;
  slug: string;
  acronym: string | null;
  imageUrl: string | null;
  location: string | null;
  game: string | null;
  playerCount: number;
  rosterPreview: EsportTeamRosterPreview[];
  /** Latest finished matches first. */
  recentForm: EsportTeamFormResult[];
}

export interface EsportTeamTitle {
  id: string;
  name: string;
  leagueName: string | null;
  serieName: string | null;
  leagueImageUrl: string | null;
  tier: string | null;
  prizepool: string | null;
  endAt: string | null;
}

export interface EsportTeamFormerPlayer {
  id: number;
  name: string;
  imageUrl: string | null;
  role: string | null;
  nationality: string | null;
  startedAt: string;
  endedAt: string;
}

export interface EsportPlayer {
  id: string;
  pandascore_id: number | null;
  name: string;
  slug: string;
  first_name: string | null;
  last_name: string | null;
  nationality: string | null;
  image_url: string | null;
  role: string | null;
  team_id: string | null;
  game: string;
  created_at: string;
  updated_at: string;
}

export interface EsportTournament {
  id: string;
  pandascore_id: number | null;
  name: string;
  slug: string;
  begin_at: string | null;
  end_at: string | null;
  prizepool: string | null;
  tier: string | null;
  league_name: string | null;
  league_image_url: string | null;
  serie_name: string | null;
  game: string;
  winner_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface EsportMatch {
  id: string;
  pandascore_id: number | null;
  name: string;
  status: string;
  match_type: string;
  number_of_games: number;
  begin_at: string | null;
  end_at: string | null;
  tournament_id: string | null;
  opponent1_id: string | null;
  opponent1_score: number | null;
  opponent2_id: string | null;
  opponent2_score: number | null;
  winner_id: string | null;
  game: string;
  created_at: string;
  updated_at: string;
}

/** Admin list rows: only the columns the admin esport tables display. */
export type AdminEsportTeamRow = Pick<
  EsportTeam,
  "id" | "pandascore_id" | "name" | "acronym" | "image_url" | "location" | "game"
>;

export type AdminEsportPlayerRow = Pick<
  EsportPlayer,
  "id" | "name" | "nationality" | "image_url" | "role"
> & { game: string | null; team_name: string | null };

export type AdminEsportTournamentRow = Pick<
  EsportTournament,
  "id" | "name" | "begin_at" | "end_at" | "prizepool" | "tier" | "league_name" | "game"
>;

export type AdminEsportMatchRow = Pick<
  EsportMatch,
  "id" | "name" | "status" | "begin_at" | "opponent1_score" | "opponent2_score"
> & {
  tournament_name: string | null;
  opponent1_name: string | null;
  opponent2_name: string | null;
};

export type AdminEsportTab = "teams" | "players" | "tournaments" | "matches";

export interface EsportLiveMatch {
  id: number;
  name: string;
  beginAt: string | null;
  game: string;
  gameSlug: string;
  league: string;
  tournament: string;
  opponents: Array<{ id: number | null; name: string; imageUrl: string | null; score: number }>;
  streams: Array<{ language: string; main: boolean; rawUrl: string }>;
}

export interface EsportResultMatch {
  id: number;
  name: string;
  status: string;
  beginAt: string | null;
  game: string;
  gameSlug: string;
  league: string;
  tournament: string;
  opponents: Array<{ name: string; imageUrl: string | null; score: number }>;
  winnerId: number | null;
}

export interface EsportCalendarTournament {
  id: number;
  name: string;
  slug: string;
  beginAt: string | null;
  endAt: string | null;
  game: string;
  gameSlug: string;
  league: string;
  leagueImageUrl: string | null;
  serie: string;
  prizepool: string | null;
  tier: string;
  status: "upcoming" | "running";
}

export interface EsportCalendarMatchTeam {
  name: string;
  acronym: string | null;
  image_url: string | null;
  pandascoreId: number | null;
}

export interface EsportCalendarMatch {
  id: string;
  pandascoreId: number | null;
  name: string;
  status: string;
  beginAt: string;
  game: string;
  tournamentId: string | null;
  opponent1: EsportCalendarMatchTeam | null;
  opponent2: EsportCalendarMatchTeam | null;
  opponent1Score: number | null;
  opponent2Score: number | null;
  winnerId: string | null;
}

export interface EsportPredictionOpponent {
  id: number;
  name: string;
  imageUrl: string | null;
}

export interface EsportPredictionMatch {
  id: number;
  name: string;
  status: string;
  beginAt: string | null;
  game: string;
  opponents: EsportPredictionOpponent[];
}

export type EsportPredictionStatus = "pending" | "won" | "lost" | "cancelled";

/** A prediction of the signed-in player, as returned by `GET /api/esport/predictions`. */
export interface EsportUserPrediction {
  id: string;
  matchName: string;
  game: string;
  predictedWinnerName: string;
  amount: number;
  status: EsportPredictionStatus;
  payout: number;
  createdAt: string;
}

export interface EsportPredictionLeaderboardRow {
  playerId: string;
  playerName: string;
  totalPredictions: number;
  correctPredictions: number;
  totalProfit: number;
  accuracyRate: number | null;
}

export interface EsportPredictionSummary {
  pending: number;
  won: number;
  accuracyRate: number | null;
  netGain: number;
}
