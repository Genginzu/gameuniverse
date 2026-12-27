"use client";

import type { ReactNode } from "react";
import { AppImage } from "@/components/ui/app-image";

interface ZoomableCoverProps {
  src: string;
  alt: string;
  label: string;
  onOpen: () => void;
  children?: ReactNode;
}

const COVER_SIZES = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw";

/**
 * Card cover shown whole in a 16:9 frame over a blurred copy of itself.
 * A click opens the media viewer; `children` render over the image (meta).
 */
export function ZoomableCover({ src, alt, label, onOpen, children }: ZoomableCoverProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className="editorial-game-detail-cover-card-img editorial-game-detail-cover-card-img--contain block w-full cursor-zoom-in text-left"
    >
      <AppImage src={src} alt="" aria-hidden fill className="is-backdrop" sizes={COVER_SIZES} />
      <AppImage src={src} alt={alt} fill sizes={COVER_SIZES} />
      {children}
    </button>
  );
}
