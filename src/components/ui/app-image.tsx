"use client";

import Image, { type ImageLoader } from "next/image";
import type { ComponentProps } from "react";
import {
  getImageStrategy,
  igdbImageLoader,
  unsplashImageLoader,
  type ImageStrategy,
} from "@/lib/utils/imageLoader";
import { wikimediaImageLoader } from "@/lib/utils/wikimediaImage";
import { localVariantLoader } from "@/lib/utils/localImageVariants";

export type AppImageProps = ComponentProps<typeof Image>;

const SOURCE_LOADERS: Partial<Record<ImageStrategy, ImageLoader>> = {
  igdb: igdbImageLoader,
  unsplash: unsplashImageLoader,
  wikimedia: wikimediaImageLoader,
  local: localVariantLoader,
};

/**
 * Drop-in replacement for `next/image` applying the project image policy
 * (see `src/lib/utils/imageLoader.ts`). Loaders are functions, which cannot
 * cross the server/client boundary: they are resolved here, client-side.
 * The Vercel optimizer is bypassed: an image is either resized by its source
 * CDN through a loader, or served as-is.
 */
export function AppImage(props: AppImageProps) {
  if (props.unoptimized || props.loader) {
    return <Image {...props} />;
  }
  const loader = SOURCE_LOADERS[getImageStrategy(props.src)];
  return loader ? <Image {...props} loader={loader} /> : <Image {...props} unoptimized />;
}
