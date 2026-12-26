import type { ImageLoaderProps } from "next/image";

export const WIKIMEDIA_HOST = "upload.wikimedia.org";

/**
 * Wikimedia only renders thumbnails at these widths; other widths are
 * refused or redirected. Requests above the original width still succeed.
 */
const WIKIMEDIA_THUMB_STEPS = [120, 250, 330, 500, 960, 1280, 1920];

const THUMBNAILABLE_EXTENSION = /\.(jpe?g|png|gif|webp|svg)$/i;

/** `/wikipedia/<project>/[thumb/]<h>/<hh>/<file>[/<width>px-<file>]` */
const WIKIMEDIA_PATH =
  /^\/(wikipedia\/[^/]+)\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2})\/([^/]+)(?:\/[^/]+)?$/;

interface WikimediaFile {
  project: string;
  hashDir: string;
  fileName: string;
}

function parseWikimediaUrl(src: string): WikimediaFile | null {
  let url: URL;
  try {
    url = new URL(src.startsWith("//") ? `https:${src}` : src);
  } catch {
    return null;
  }
  if (url.hostname !== WIKIMEDIA_HOST) {
    return null;
  }
  const match = url.pathname.match(WIKIMEDIA_PATH);
  if (!match || !THUMBNAILABLE_EXTENSION.test(match[3])) {
    return null;
  }
  return { project: match[1], hashDir: match[2], fileName: match[3] };
}

/** True when the URL points to a Wikimedia file the thumbnail service can resize. */
export function isResizableWikimediaUrl(src: string): boolean {
  return parseWikimediaUrl(src) !== null;
}

/**
 * Rewrites a Wikimedia original or thumbnail URL to the standard thumbnail
 * width covering the requested one, so Wikimedia resizes instead of Vercel.
 * SVG files are rasterized by Wikimedia, hence the `.png` suffix.
 */
export function wikimediaImageLoader({ src, width }: ImageLoaderProps): string {
  const file = parseWikimediaUrl(src);
  if (!file) {
    return src;
  }
  const step =
    WIKIMEDIA_THUMB_STEPS.find((candidate) => candidate >= width) ??
    WIKIMEDIA_THUMB_STEPS[WIKIMEDIA_THUMB_STEPS.length - 1];
  const suffix = /\.svg$/i.test(file.fileName) ? ".png" : "";
  return `https://${WIKIMEDIA_HOST}/${file.project}/thumb/${file.hashDir}/${file.fileName}/${step}px-${file.fileName}${suffix}`;
}
