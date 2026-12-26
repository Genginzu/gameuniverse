/** Running then upcoming PandaScore matches of a tournament (`/api/esport/tournaments/[id]/matches`). */
import "server-only";

import { getRunningMatches, getUpcomingMatches } from "@/lib/pandascore/client";

export async function getTournamentMatches(tournamentId: number) {
  const [upcoming, running] = await Promise.all([
    getUpcomingMatches({ "filter[tournament_id]": tournamentId, per_page: 20, sort: "begin_at" }),
    getRunningMatches({ "filter[tournament_id]": tournamentId, per_page: 10 }),
  ]);

  return [...running, ...upcoming]
    .filter((m) => m.opponents.length === 2)
    .map((m) => ({
      id: m.id,
      name: m.name,
      status: m.status,
      beginAt: m.begin_at,
      game: m.videogame.name,
      opponents: m.opponents.map((o) => ({
        id: o.opponent.id,
        name: o.opponent.name,
        imageUrl: "image_url" in o.opponent ? o.opponent.image_url : null,
      })),
    }));
}
