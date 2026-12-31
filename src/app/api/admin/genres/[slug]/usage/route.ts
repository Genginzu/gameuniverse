import { createAdminUsageRoute } from "@/lib/api/adminUsageRoute";

export const GET = createAdminUsageRoute({
  table: "genres",
  keyColumn: "slug",
  param: "slug",
  references: [{ table: "game_genres", column: "genre_id" }],
  blockingReferences: [
    { table: "groups", column: "genre_id" },
    { table: "communities", column: "genre_id" },
  ],
});
