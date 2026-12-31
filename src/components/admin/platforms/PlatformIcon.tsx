"use client";

import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import { isPlatformIconImage } from "@/lib/utils/platformDisplayName";

/** Renders a platform icon stored either as an Iconify name or as an image URL. */
export function PlatformIcon({ icon, alt }: { icon?: string; alt: string }) {
  if (!icon) return <span className="text-gray-400">—</span>;
  if (isPlatformIconImage(icon)) {
    return (
      <AppImage
        src={icon}
        alt={alt}
        width={24}
        height={24}
        className="h-6 w-6 rounded object-contain"
      />
    );
  }
  return (
    <Icon icon={icon} aria-label={alt} className="h-6 w-6 text-gray-700 dark:text-gray-300" />
  );
}
