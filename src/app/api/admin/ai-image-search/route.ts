import { NextResponse } from "next/server";
import { z } from "zod";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { isPublicHttpsUrl } from "@/lib/utils/publicUrl";

const requestSchema = z.object({
  characterName: z.string().min(1).max(255),
  gameNames: z.array(z.string().max(255)).optional(),
  imageType: z.enum(["main", "background"]),
});

export const maxDuration = 30;

const GOOGLE_CSE_API = "https://www.googleapis.com/customsearch/v1";
const RESULT_CACHE_TTL_MS = 60 * 60_000;
const RESULT_CACHE_MAX = 200;

interface ImageSearchResult {
  imageUrl: string | null;
  source: string | null;
}

// Per-instance cache: the same character search re-run within the hour costs no CSE query.
const resultCache = new Map<string, { result: ImageSearchResult; expiresAt: number }>();

function readCache(query: string): ImageSearchResult | null {
  const entry = resultCache.get(query);
  if (!entry) return null;
  if (entry.expiresAt > Date.now()) return entry.result;
  resultCache.delete(query);
  return null;
}

function writeCache(query: string, result: ImageSearchResult): void {
  if (resultCache.size >= RESULT_CACHE_MAX) {
    const oldest = resultCache.keys().next().value;
    if (oldest !== undefined) resultCache.delete(oldest);
  }
  resultCache.set(query, { result, expiresAt: Date.now() + RESULT_CACHE_TTL_MS });
}

interface GoogleSearchItem {
  link: string;
  image?: { contextLink?: string };
  displayLink?: string;
}

/**
 * Build a Google-optimised search query for the character image.
 */
function buildQuery(
  characterName: string,
  gameNames: string[] | undefined,
  imageType: "main" | "background"
): string {
  const games = gameNames?.length ? gameNames.join(" ") : "";
  if (imageType === "main") {
    return `${characterName} ${games} video game character official portrait`.trim();
  }
  return `${characterName} ${games} video game wallpaper key art`.trim();
}

/**
 * Validate that a URL actually serves an image. The URL comes from third-party
 * search results, so it must be a public HTTPS host (SSRF guard) and redirects
 * are not followed (a public URL could bounce to an internal address).
 */
async function isReachableImage(url: string): Promise<boolean> {
  if (!(await isPublicHttpsUrl(url))) return false;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(5_000),
      redirect: "manual",
    });
    return res.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  } catch {
    return false;
  }
}

export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminImageSearch", body: requestSchema },
  async ({ body }) => {
    const { characterName, gameNames, imageType } = body;

    const apiKey = process.env.GOOGLE_CSE_API_KEY;
    const cx = process.env.GOOGLE_CSE_CX;

    if (!apiKey || !cx) {
      logger.error("Google CSE not configured — GOOGLE_CSE_API_KEY or GOOGLE_CSE_CX missing");
      return NextResponse.json({ error: "Image search not configured" }, { status: 503 });
    }

    const query = buildQuery(characterName, gameNames, imageType);
    const cacheKey = `${imageType}:${query}`;
    const cached = readCache(cacheKey);
    if (cached) return NextResponse.json(cached);

    const params = new URLSearchParams({
      key: apiKey,
      cx,
      q: query,
      searchType: "image",
      num: "5",
      safe: "active",
      imgSize: imageType === "main" ? "large" : "xlarge",
    });
    // Key art and wallpapers are not photos: only portraits filter on the image type.
    if (imageType === "main") params.set("imgType", "photo");

    const res = await fetch(`${GOOGLE_CSE_API}?${params}`, {
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      logger.error("Google CSE request failed", { status: res.status });
      return NextResponse.json({ imageUrl: null, source: null });
    }

    const data = await res.json();
    const items: GoogleSearchItem[] = data.items ?? [];

    // HEAD checks run in parallel; the first reachable result in ranking order wins.
    const reachable = await Promise.all(items.map((item) => isReachableImage(item.link)));
    const match = items.find((_, index) => reachable[index]);
    const result: ImageSearchResult = match
      ? { imageUrl: match.link, source: match.displayLink || match.image?.contextLink || null }
      : { imageUrl: null, source: null };

    writeCache(cacheKey, result);
    return NextResponse.json(result);
  }
);
