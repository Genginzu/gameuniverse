import { NextResponse } from "next/server";
import { z } from "zod";
import { defineRoute, validationError } from "@/lib/api/route";
import { generateGameImageUploadUrl } from "@/lib/services/uploadService";
import { gameImageUploadRequestSchema } from "@/lib/validations/uploadValidation";
import { getExtensionFromMimeType } from "@/lib/utils/uploadUtils";
import { logger } from "@/lib/logger";

const gameIdSchema = z.string().uuid();

/**
 * POST /api/admin/games/[id]/images
 * Signed upload URL for a game image, stored in `game-images` under
 * `games/<id>/`. The game may not exist yet: the creation form uploads under
 * the id it will create the game with.
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "gameImageUpload", body: gameImageUploadRequestSchema },
  async ({ params, body }) => {
    const gameId = gameIdSchema.safeParse(params.id);
    if (!gameId.success) throw validationError(undefined, "Invalid game ID");

    try {
      const { signedUrl, publicUrl } = await generateGameImageUploadUrl(
        gameId.data,
        body.kind,
        getExtensionFromMimeType(body.contentType)
      );
      return NextResponse.json({ signedUrl, publicUrl });
    } catch (error) {
      logger.error("Game image signed URL generation failed", { gameId: gameId.data, error });
      return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
    }
  }
);
