/**
 * Re-tints the "cover unavailable" placeholder (public/assets/no-cover.png) with the site
 * palette. A raster image cannot read CSS variables, so run this after a rebrand:
 *
 *   bun scripts/dev/recolor-no-cover.ts
 *
 * The tint keeps the image luminance and replaces its chroma with BRAND_COLORS.primary[500],
 * so it can be re-run on an already tinted file.
 *
 * The PNG is the master. Browsers receive the lighter WebP build (no-cover.webp), which
 * next.config.js serves for both URLs: the Vercel image optimizer is not used.
 */
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { BRAND_COLORS } from "../../src/lib/utils/brand-colors";

const PLACEHOLDER_PATH = "public/assets/no-cover.png";
const DELIVERED_PATH = "public/assets/no-cover.webp";
const DELIVERED_WIDTH = 600;

async function recolorPlaceholder(): Promise<void> {
  const source = readFileSync(PLACEHOLDER_PATH);
  const tinted = await sharp(source)
    .tint(BRAND_COLORS.primary[500])
    .png({ compressionLevel: 9 })
    .toBuffer();
  writeFileSync(PLACEHOLDER_PATH, tinted);
  console.log(`Tinted ${PLACEHOLDER_PATH} with ${BRAND_COLORS.primary[500]}`);

  const delivered = await sharp(tinted)
    .resize({ width: DELIVERED_WIDTH })
    .webp({ quality: 72, effort: 6 })
    .toFile(DELIVERED_PATH);
  console.log(`Wrote ${DELIVERED_PATH} (${delivered.width}x${delivered.height}, ${delivered.size} B)`);
}

await recolorPlaceholder();
