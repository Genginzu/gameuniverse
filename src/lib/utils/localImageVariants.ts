import type { ImageLoaderProps } from "next/image";

/**
 * Local images shipped with pre-sized copies in `public/`, as
 * `{name}-{width}.{ext}` next to the original, which is the largest size.
 * Regenerate the copies when the original changes.
 */
const LOCAL_VARIANTS: Record<string, { widths: number[]; originalWidth: number }> = {
  "/assets/home-hero.webp": { widths: [640, 1080], originalWidth: 1536 },
};

export function hasLocalVariants(src: string): boolean {
  return src in LOCAL_VARIANTS;
}

/** Picks the smallest pre-sized copy covering the requested width. */
export function localVariantLoader({ src, width }: ImageLoaderProps): string {
  const variants = LOCAL_VARIANTS[src];
  if (!variants) return src;
  const fit = variants.widths.find((candidate) => candidate >= width);
  if (!fit) return `${src}?w=${variants.originalWidth}`;
  return src.replace(/(\.[a-z0-9]+)$/i, `-${fit}$1`);
}
