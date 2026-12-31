import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { conflict, defineRoute } from "@/lib/api/route";
import {
  achievementQuerySchema,
  adminAchievementFormSchema,
} from "@/lib/validations/admin-achievement-form";
import {
  createAdminAchievement,
  listAdminAchievements,
} from "@/lib/services/admin-achievements/achievementCatalog";

// achievement_catalog only has a public SELECT policy: writes need the service role.

/**
 * GET /api/admin/achievements — List achievements with pagination, search, sort
 */
export const GET = defineRoute(
  { auth: "admin", query: achievementQuerySchema },
  async ({ query }) => {
    const { page, limit } = query;
    const { achievements, totalCount } = await listAdminAchievements(getSupabaseAdmin(), query);
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      achievements,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  }
);

/**
 * POST /api/admin/achievements — Create a new achievement
 */
export const POST = defineRoute(
  { auth: "admin", body: adminAchievementFormSchema },
  async ({ body }) => {
    const achievement = await createAdminAchievement(getSupabaseAdmin(), body);
    if (!achievement) throw conflict("Achievement key already exists");
    return NextResponse.json({ achievement }, { status: 201 });
  }
);
