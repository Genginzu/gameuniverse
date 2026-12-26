/**
 * Resizes the post images already stored in the `post-images` bucket.
 *
 * Uploads are now resized in the browser (1280 px, WebP), but files sent
 * before that change are still served at full size: the Vercel optimizer is
 * not used. This rewrites each oversized file in place (same path, so the
 * URLs stored in posts keep working) as a 1280 px WebP.
 *
 * Usage:
 *   bun scripts/db/resize-post-images.ts            # dry run: lists what would change
 *   bun scripts/db/resize-post-images.ts --apply    # rewrites the files
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (storage
 * writes bypass RLS). GIFs are skipped (animation). A file is only rewritten
 * when the WebP is smaller. The Content-Type becomes image/webp while the
 * extension stays: browsers decode by content type.
 */

import sharp from "sharp";
import { createScriptClient } from "../igdb-import/shared/supabase-client";

const BUCKET = "post-images";
const MAX_DIMENSION = 1280;
const QUALITY = 85;
const LIST_PAGE = 1000;

const apply = process.argv.includes("--apply");
const storage = createScriptClient().storage.from(BUCKET);

async function listFolder(prefix: string): Promise<{ name: string; isFolder: boolean }[]> {
  const entries: { name: string; isFolder: boolean }[] = [];
  for (let offset = 0; ; offset += LIST_PAGE) {
    const { data, error } = await storage.list(prefix, { limit: LIST_PAGE, offset });
    if (error) throw new Error(`list ${prefix || "/"}: ${error.message}`);
    for (const item of data ?? []) {
      entries.push({ name: item.name, isFolder: item.id === null });
    }
    if (!data || data.length < LIST_PAGE) return entries;
  }
}

async function listAllFiles(): Promise<string[]> {
  const files: string[] = [];
  for (const top of await listFolder("")) {
    if (!top.isFolder) {
      files.push(top.name);
      continue;
    }
    for (const entry of await listFolder(top.name)) {
      if (!entry.isFolder) files.push(`${top.name}/${entry.name}`);
    }
  }
  return files;
}

async function resizeOne(path: string): Promise<{ before: number; after: number } | null> {
  if (/\.gif$/i.test(path)) return null;
  const { data, error } = await storage.download(path);
  if (error || !data) throw new Error(`download ${path}: ${error?.message}`);
  const original = Buffer.from(await data.arrayBuffer());

  const meta = await sharp(original).metadata();
  const oversized = (meta.width ?? 0) > MAX_DIMENSION || (meta.height ?? 0) > MAX_DIMENSION;
  const resized = await sharp(original)
    .rotate()
    .resize({
      width: MAX_DIMENSION,
      height: MAX_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: QUALITY })
    .toBuffer();
  if (!oversized && resized.length >= original.length * 0.8) return null;
  if (resized.length >= original.length) return null;

  if (apply) {
    const { error: uploadError } = await storage.upload(path, resized, {
      contentType: "image/webp",
      upsert: true,
    });
    if (uploadError) throw new Error(`upload ${path}: ${uploadError.message}`);
  }
  return { before: original.length, after: resized.length };
}

async function main() {
  const files = await listAllFiles();
  console.log(`${files.length} files in ${BUCKET}${apply ? "" : " (dry run)"}`);

  let before = 0;
  let after = 0;
  let changed = 0;
  for (const path of files) {
    try {
      const result = await resizeOne(path);
      if (!result) continue;
      changed += 1;
      before += result.before;
      after += result.after;
      console.log(
        `${apply ? "resized" : "would resize"} ${path}: ${result.before} -> ${result.after} B`
      );
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    }
  }
  console.log(
    `${changed} files, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`
  );
}

await main();
