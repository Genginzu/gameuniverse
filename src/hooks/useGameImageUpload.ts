"use client";

import { useCallback, useState } from "react";

import { isAllowedMimeType, isValidFileSize } from "@/lib/validations/uploadValidation";
import { resizeImageFile } from "@/lib/utils/resizeImage";
import { GAME_IMAGE_RESIZE, type GameImageKind, type UploadResponse } from "@/types/upload";

/** Upload failure, as an `admin.games.form.imageUpload.errors.*` key. */
export type GameImageUploadError = "invalidFormat" | "fileTooLarge" | "uploadFailed";

class UploadError extends Error {
  constructor(readonly code: GameImageUploadError) {
    super(code);
  }
}

async function uploadOne(gameId: string, file: File, kind: GameImageKind): Promise<string> {
  if (!isAllowedMimeType(file.type)) throw new UploadError("invalidFormat");
  const image = await resizeImageFile(file, GAME_IMAGE_RESIZE[kind]);
  if (!isValidFileSize(image.size)) throw new UploadError("fileTooLarge");

  const contentType = image.type || file.type;
  const response = await fetch(`/api/admin/games/${gameId}/images`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, contentType, fileSize: image.size }),
  });
  if (!response.ok) throw new UploadError("uploadFailed");
  const { signedUrl, publicUrl }: UploadResponse = await response.json();

  const stored = await fetch(signedUrl, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: image,
  });
  if (!stored.ok) throw new UploadError("uploadFailed");
  return publicUrl;
}

/**
 * Uploads admin game images to Supabase Storage (`game-images/games/<gameId>/`),
 * resized in the browser first. Resolves with the public URLs of the files
 * that succeeded; `error` holds the last failure.
 */
export function useGameImageUpload(gameId: string | undefined) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<GameImageUploadError | null>(null);

  const upload = useCallback(
    async (files: File[], kind: GameImageKind): Promise<string[]> => {
      if (!gameId || files.length === 0) return [];
      setUploading(true);
      setError(null);
      const urls: string[] = [];
      for (const file of files) {
        try {
          urls.push(await uploadOne(gameId, file, kind));
        } catch (err) {
          setError(err instanceof UploadError ? err.code : "uploadFailed");
        }
      }
      setUploading(false);
      return urls;
    },
    [gameId]
  );

  return { upload, uploading, error, enabled: Boolean(gameId) };
}
