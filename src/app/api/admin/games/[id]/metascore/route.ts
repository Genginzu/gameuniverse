import { z } from "zod";
import { defineRoute } from "@/lib/api/route";
import { resultResponse } from "@/lib/api/adminGameResponse";
import { setAdminGameMetascore } from "@/lib/services/admin-games/setAdminGameMetascore";

const metascoreSchema = z.union([
  z.object({ metascore: z.number().int().min(0).max(100), tbd: z.literal(false).default(false) }),
  z.object({ metascore: z.null().default(null), tbd: z.literal(true) }),
]);

/**
 * PUT /api/admin/games/[id]/metascore   Body: { metascore } | { tbd: true }
 * Sets the metascore by hand, or marks it TBD (no Metacritic score, now or
 * later), from the global sync "not found on Metacritic" list.
 */
export const PUT = defineRoute(
  { auth: "admin", body: metascoreSchema },
  async ({ body, params, user }) =>
    resultResponse(await setAdminGameMetascore(params.id, body, user.id))
);
