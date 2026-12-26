import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { swapProfileImage } from "@/lib/services/profileImageService";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { uploadConfirmSchema } from "@/lib/validations/uploadValidation";
import { getBucketName, isOwnedStorageUrl } from "@/lib/utils/uploadUtils";
import { CONTEXT_TO_PROFILE_FIELD } from "@/types/upload";

export const POST = defineRoute(
  { auth: "required", rateLimit: "upload", writesContent: true, body: uploadConfirmSchema },
  async ({ user, body }) => {
    const { context, publicUrl } = body;
    const bucket = getBucketName(context);

    // The URL comes from the client: it must point to a file this user uploaded
    // in the matching bucket, otherwise it could reference (and later delete)
    // another user's file or an external tracking image.
    if (!isOwnedStorageUrl(publicUrl, bucket, user.id)) {
      throw validationError(undefined, "Invalid file URL");
    }

    const supabase = await createRouteHandlerClient();
    const profile = await swapProfileImage(supabase, {
      userId: user.id,
      context,
      profileField: CONTEXT_TO_PROFILE_FIELD[context],
      bucket,
      publicUrl,
    });
    if (!profile) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    return NextResponse.json({ success: true, profile });
  }
);
