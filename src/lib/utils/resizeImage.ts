export interface ResizeImageOptions {
  maxWidth: number;
  maxHeight: number;
  format: string;
  quality: number;
}

const FALLBACK_FORMAT = "image/jpeg";

/** Largest size fitting in the box while keeping the aspect ratio; never upscales. */
export function fitWithin(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function encodeCanvas(canvas: HTMLCanvasElement, format: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, quality));
}

/**
 * Downscales and re-encodes an image in the browser before it is uploaded.
 * Uploaded files are served as-is (no Vercel optimizer), so a 5 MB phone
 * photo would otherwise reach every reader at full size.
 *
 * Returns the original file when it cannot be processed (GIF animation, no
 * canvas support) or when re-encoding would not make it smaller.
 */
export async function resizeImageFile(file: File, options: ResizeImageOptions): Promise<Blob> {
  if (file.type === "image/gif" || typeof createImageBitmap !== "function") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const target = fitWithin(bitmap.width, bitmap.height, options.maxWidth, options.maxHeight);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return file;
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, target.width, target.height);
    bitmap.close();

    let encoded = await encodeCanvas(canvas, options.format, options.quality);
    // Browsers without an encoder for the format fall back to PNG.
    if (encoded && encoded.type !== options.format) {
      encoded = await encodeCanvas(canvas, FALLBACK_FORMAT, options.quality);
    }
    return encoded && encoded.size < file.size ? encoded : file;
  } catch {
    return file;
  }
}
