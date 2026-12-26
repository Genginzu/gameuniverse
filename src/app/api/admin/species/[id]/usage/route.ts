import { createAdminUsageRoute } from "@/lib/api/adminUsageRoute";

export const GET = createAdminUsageRoute({
  table: "species",
  keyColumn: "id",
  param: "id",
  references: [{ table: "characters", column: "species_id" }],
});
