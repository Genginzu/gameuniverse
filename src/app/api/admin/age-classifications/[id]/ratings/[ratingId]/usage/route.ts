import { createAdminUsageRoute } from "@/lib/api/adminUsageRoute";

export const GET = createAdminUsageRoute({
  table: "ratings",
  keyColumn: "id",
  param: "ratingId",
  references: [{ table: "game_ratings", column: "rating_id" }],
});
