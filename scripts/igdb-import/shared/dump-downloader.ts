/**
 * IGDB Data Dump Downloader.
 *
 * Downloads CSV data dumps from the IGDB API (/v4/dumps endpoint).
 * Each endpoint (games, genres, platforms…) has a daily-updated CSV dump.
 * The API returns a presigned S3 URL valid for 5 minutes.
 */

import { IGDBService } from "../../../src/lib/services/igdbService";
import { existsSync, mkdirSync, readdirSync, unlinkSync } from "fs";
import { writeFile } from "fs/promises";
import { join } from "path";

const IGDB_API_URL = "https://api.igdb.com/v4";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AGE_MS = 30 * DAY_MS;

const GAME_DUMP_ENDPOINTS = [
  "games",
  "covers",
  "screenshots",
  "artworks",
  "genres",
  "involved_companies",
  "companies",
  "platforms",
  "game_videos",
  "age_ratings",
  "language_supports",
  "languages",
  "language_support_types",
];

const CHARACTER_DUMP_ENDPOINTS = [
  "characters",
  "character_mug_shots",
  "character_genders",
  "character_species",
];

interface DumpDownloadInfo {
  s3_url: string;
  endpoint: string;
  file_name: string;
  size_bytes: number;
  updated_at: number;
  schema_version: string;
  schema: Record<string, string>;
}

/** Get the S3 download URL for a specific endpoint dump */
async function getDumpDownloadUrl(endpoint: string, verbose: boolean): Promise<DumpDownloadInfo> {
  const accessToken = await IGDBService.getAccessToken();

  const response = await fetch(`${IGDB_API_URL}/dumps/${endpoint}`, {
    method: "GET",
    headers: {
      "Client-ID": process.env.IGDB_CLIENT_ID!,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to get dump for "${endpoint}": ${response.status} - ${text}`);
  }

  const info = (await response.json()) as DumpDownloadInfo;
  if (verbose) {
    const sizeMb = (info.size_bytes / 1024 / 1024).toFixed(1);
    console.log(`[DumpDownloader] ${endpoint}: ${sizeMb} MB (${info.file_name})`);
  }
  return info;
}

/** Dump files of one endpoint, named `{endpoint}_{YYYY-MM-DD}.csv`. */
function listDumpFiles(endpoint: string, dumpsDir: string): string[] {
  const prefix = `${endpoint}_`;
  return readdirSync(dumpsDir).filter((f) => f.startsWith(prefix) && f.endsWith(".csv"));
}

/** Find an existing dump file for an endpoint that is less than 30 days old. */
function findExistingDump(
  endpoint: string,
  dumpsDir: string
): { path: string; fileName: string; ageInDays: number } | null {
  if (!existsSync(dumpsDir)) return null;

  for (const fileName of listDumpFiles(endpoint, dumpsDir)) {
    const fileDate = new Date(fileName.slice(endpoint.length + 1, -4));
    if (isNaN(fileDate.getTime())) continue;

    const ageMs = Date.now() - fileDate.getTime();
    if (ageMs < MAX_AGE_MS) {
      return {
        path: join(dumpsDir, fileName),
        fileName,
        ageInDays: Math.floor(ageMs / DAY_MS),
      };
    }
  }

  return null;
}

/** Delete old dump files for an endpoint, keeping only the current one */
function cleanOldDumps(
  endpoint: string,
  dumpsDir: string,
  keepFileName: string,
  verbose: boolean
): void {
  for (const oldFile of listDumpFiles(endpoint, dumpsDir)) {
    if (oldFile === keepFileName) continue;
    try {
      unlinkSync(join(dumpsDir, oldFile));
      if (verbose) console.log(`[DumpDownloader] Deleted old dump: ${oldFile}`);
    } catch {
      /* ignore */
    }
  }
}

/**
 * Download a CSV dump from S3 and save it with a date suffix.
 * A cached file younger than 30 days is reused; older files are deleted.
 * Returns the local file path.
 */
export async function downloadDumpCsv(
  endpoint: string,
  dumpsDir: string,
  verbose: boolean
): Promise<string> {
  if (!existsSync(dumpsDir)) {
    mkdirSync(dumpsDir, { recursive: true });
  }

  const existing = findExistingDump(endpoint, dumpsDir);
  if (existing) {
    if (verbose) {
      console.log(
        `[DumpDownloader] Using cached ${existing.fileName} (${existing.ageInDays}d old)`
      );
    }
    return existing.path;
  }

  const info = await getDumpDownloadUrl(endpoint, verbose);
  const today = new Date().toISOString().split("T")[0];
  const fileName = `${endpoint}_${today}.csv`;
  const localPath = join(dumpsDir, fileName);

  if (verbose) {
    console.log(`[DumpDownloader] Downloading ${endpoint} → ${fileName}...`);
  }

  const response = await fetch(info.s3_url);
  if (!response.ok) {
    throw new Error(`Failed to download ${endpoint} CSV: ${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await writeFile(localPath, buffer);
  cleanOldDumps(endpoint, dumpsDir, fileName, verbose);

  if (verbose) {
    const sizeMb = (buffer.length / 1024 / 1024).toFixed(1);
    console.log(`[DumpDownloader] Downloaded ${endpoint}: ${sizeMb} MB`);
  }

  return localPath;
}

/** Download each endpoint's dump, skipping failures. Returns endpoint → local path. */
async function downloadDumps(
  endpoints: string[],
  kind: string,
  dumpsDir: string,
  verbose: boolean
): Promise<Map<string, string>> {
  console.log(`[DumpDownloader] Downloading ${endpoints.length} ${kind}-related dumps...`);
  const paths = new Map<string, string>();

  for (const endpoint of endpoints) {
    try {
      paths.set(endpoint, await downloadDumpCsv(endpoint, dumpsDir, verbose));
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[DumpDownloader] Skipping ${endpoint}: ${msg}`);
    }
  }

  console.log(`[DumpDownloader] Downloaded ${paths.size}/${endpoints.length} dumps`);
  return paths;
}

export function downloadGameDumps(dumpsDir: string, verbose: boolean) {
  return downloadDumps(GAME_DUMP_ENDPOINTS, "game", dumpsDir, verbose);
}

export function downloadCharacterDumps(dumpsDir: string, verbose: boolean) {
  return downloadDumps(CHARACTER_DUMP_ENDPOINTS, "character", dumpsDir, verbose);
}
