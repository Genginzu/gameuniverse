// Types partagés pour le système d'upload d'images (avatar, bannière)

import type { Profile } from "@/types/profile";

export type UploadContext =
  "avatars" | "banners" | "post-images" | "group-images" | "community-images";

export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 Mo

export type ProfileUploadContext = "avatars" | "banners";

export const CONTEXT_TO_PROFILE_FIELD: Record<ProfileUploadContext, "avatar_url" | "banner_url"> = {
  avatars: "avatar_url",
  banners: "banner_url",
};

export interface SignedUploadUrlParams {
  context: UploadContext;
  userId: string;
  contentType: string;
  extension: string;
}

export interface SignedUploadUrlResult {
  signedUrl: string;
  publicUrl: string;
  storagePath: string;
}

export interface UploadRequest {
  context: UploadContext;
  contentType: string;
  fileSize: number;
}

export interface UploadResponse {
  signedUrl: string;
  publicUrl: string;
}

export interface UploadConfirmRequest {
  context: UploadContext;
  publicUrl: string;
}

export interface UploadConfirmResponse {
  success: boolean;
  profile: Profile;
}

/** Contextes d'upload utilisant l'éditeur de crop (avatar-like ou bannière). */
export type CroppableUploadContext = "avatars" | "banners" | "group-images" | "community-images";

/** Dimensions de sortie par contexte d'upload croppable */
export const OUTPUT_DIMENSIONS: Record<CroppableUploadContext, { width: number; height: number }> =
  {
    avatars: { width: 256, height: 256 },
    banners: { width: 1280, height: 400 },
    "group-images": { width: 512, height: 512 },
    "community-images": { width: 512, height: 512 },
  };

/** Configuration WebP par défaut pour le crop */
export const CROP_OUTPUT_FORMAT = "image/webp";
export const CROP_OUTPUT_QUALITY = 0.9;

/**
 * Post images are resized in the browser before upload: the feed shows them
 * full column width (~640 px), doubled for retina screens.
 */
export const POST_IMAGE_RESIZE = {
  maxWidth: 1280,
  maxHeight: 1280,
  format: "image/webp",
  quality: 0.85,
} as const;

/** Limites de zoom */
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.01;
