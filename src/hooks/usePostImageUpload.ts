"use client";

import { useState, useCallback, useRef } from "react";

import { isAllowedMimeType, isValidFileSize } from "@/lib/validations/uploadValidation";
import { resizeImageFile } from "@/lib/utils/resizeImage";
import { MAX_FILE_SIZE_BYTES, POST_IMAGE_RESIZE, type UploadResponse } from "@/types/upload";

export interface UsePostImageUploadReturn {
  previewUrl: string | null;
  uploadedUrl: string | null;
  uploading: boolean;
  progress: number;
  error: string | null;
  handleFileSelect: (file: File) => void;
  clearImage: () => void;
}

/**
 * Hook simplifié pour uploader une image de post vers Supabase Storage.
 * Contrairement à useImageUpload, pas d'étape "confirm" (pas de champ profil à mettre à jour).
 * L'URL publique est retournée directement après l'upload.
 */
export function usePostImageUpload(): UsePostImageUploadReturn {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<XMLHttpRequest | null>(null);

  const clearImage = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setUploadedUrl(null);
    setError(null);
    setProgress(0);
  }, [previewUrl]);

  const uploadToStorage = useCallback((signedUrl: string, image: Blob): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      abortRef.current = xhr;

      xhr.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          setProgress(Math.round((event.loaded / event.total) * 100));
        }
      });

      xhr.addEventListener("load", () => {
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error("storageUploadFailed"));
      });

      xhr.addEventListener("error", () => reject(new Error("storageUploadFailed")));
      xhr.open("PUT", signedUrl);
      xhr.setRequestHeader("Content-Type", image.type);
      xhr.send(image);
    });
  }, []);

  const handleFileSelect = useCallback(
    async (file: File) => {
      setError(null);

      if (!isAllowedMimeType(file.type)) {
        setError("invalidFormat");
        return;
      }

      // Resizing first lets large phone photos fit under the upload limit.
      setUploading(true);
      const image = await resizeImageFile(file, POST_IMAGE_RESIZE);
      if (!isValidFileSize(image.size) || image.size > MAX_FILE_SIZE_BYTES) {
        setUploading(false);
        setError("fileTooLarge");
        return;
      }

      // Show local preview immediately
      const objectUrl = URL.createObjectURL(image);
      setPreviewUrl(objectUrl);
      setProgress(0);

      try {
        // Step 1: Get signed upload URL
        const response = await fetch("/api/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            context: "post-images",
            contentType: image.type,
            fileSize: image.size,
          }),
        });

        if (!response.ok) throw new Error("presignedFailed");

        const { signedUrl, publicUrl }: UploadResponse = await response.json();

        // Step 2: Upload directly to Supabase Storage
        await uploadToStorage(signedUrl, image);

        setUploadedUrl(publicUrl);
      } catch (err) {
        const message = err instanceof Error ? err.message : "uploadError";
        setError(message);
        URL.revokeObjectURL(objectUrl);
        setPreviewUrl(null);
      } finally {
        setUploading(false);
        abortRef.current = null;
      }
    },
    [uploadToStorage]
  );

  return {
    previewUrl,
    uploadedUrl,
    uploading,
    progress,
    error,
    handleFileSelect,
    clearImage,
  };
}
