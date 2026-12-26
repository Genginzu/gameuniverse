/**
 * Runs the unit/integration suite with `bun test` in two passes:
 * - "node": `*.test.ts` files, no DOM.
 * - "dom": `*.test.tsx` files, jsdom + test/setup-dom.ts preload.
 *
 * `bun test` cannot pick an environment per file extension, so this script
 * builds each file list and starts one `bun test` process per pass.
 *
 * Usage: bun run test [filters...] [bun test flags...]
 *   Filters are path substrings or globs (`src/hooks/__tests__/`, `src/lib/services/__tests__/player*`).
 *   Flags are forwarded to both passes (`--shard=1/4`, `-t name`, `--coverage`, `--update-snapshots`).
 */

import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { rm } from "node:fs/promises";

interface TestPass {
  name: "node" | "dom";
  patterns: string[];
  workers: number;
  extraArgs: string[];
}

const CPU_COUNT = availableParallelism();

// Measured on a 20-core machine: both passes are fastest around 4 workers
// (node 6.7 s, jsdom 15 s). More workers contend on CPU and disk: 16 jsdom
// workers take 51 s, 8 node workers 17 s.
const WORKERS = Math.min(4, CPU_COUNT);

const PASSES: TestPass[] = [
  {
    name: "node",
    patterns: [
      "src/**/__tests__/*.test.ts",
      "scripts/__tests__/*.test.ts",
      "test/integration/**/*.test.ts",
      "test/scripts/**/*.test.ts",
    ],
    workers: WORKERS,
    extraArgs: ["--preload", "./test/setup-node.ts"],
  },
  {
    name: "dom",
    patterns: ["src/**/__tests__/*.test.tsx", "test/integration/**/*.test.tsx"],
    workers: WORKERS,
    extraArgs: ["--environment=jsdom", "--preload", "./test/setup-dom.ts"],
  },
];

const FLAGS_WITH_VALUE = new Set([
  "-t",
  "--test-name-pattern",
  "--timeout",
  "--shard",
  "--reporter",
  "--reporter-outfile",
  "--coverage-dir",
  "--coverage-reporter",
  "--timings",
  "--rerun-each",
  "--retry",
]);

function splitArgs(args: string[]): { filters: string[]; flags: string[] } {
  const filters: string[] = [];
  const flags: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith("-")) {
      filters.push(normalizePath(arg));
      continue;
    }
    flags.push(arg);
    if (FLAGS_WITH_VALUE.has(arg) && i + 1 < args.length) flags.push(args[++i]);
  }
  return { filters, flags };
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\.\//, "");
}

function matchesFilter(file: string, filter: string): boolean {
  if (/[*?[{]/.test(filter)) return new Bun.Glob(filter).match(file);
  return file.includes(filter);
}

async function collectFiles(pass: TestPass, filters: string[]): Promise<string[]> {
  const files = new Set<string>();
  for (const pattern of pass.patterns) {
    for await (const file of new Bun.Glob(pattern).scan({ onlyFiles: true })) {
      files.add(normalizePath(file));
    }
  }
  return [...files]
    .filter((file) => filters.length === 0 || filters.some((f) => matchesFilter(file, f)))
    .sort();
}

function coverageArgs(pass: TestPass, flags: string[]): string[] {
  const wantsCoverage = flags.some((f) => f.startsWith("--coverage"));
  const hasDir = flags.some((f) => f.startsWith("--coverage-dir"));
  return wantsCoverage && !hasDir ? [`--coverage-dir=coverage/${pass.name}`] : [];
}

async function runPass(pass: TestPass, files: string[], flags: string[]): Promise<number> {
  const listFile = join(tmpdir(), `bun-test-${pass.name}-${process.pid}.txt`);
  await Bun.write(listFile, files.join("\n"));
  console.log(`\n[${pass.name}] ${files.length} test files, ${pass.workers} workers`);
  try {
    const proc = Bun.spawn(
      [
        process.execPath,
        "test",
        `--parallel=${pass.workers}`,
        "--isolate=modules",
        ...pass.extraArgs,
        ...coverageArgs(pass, flags),
        ...flags,
        `--files-from=${listFile}`,
      ],
      { stdio: ["inherit", "inherit", "inherit"] }
    );
    return await proc.exited;
  } finally {
    await rm(listFile, { force: true });
  }
}

async function main(): Promise<number> {
  const { filters, flags } = splitArgs(process.argv.slice(2));
  const planned = await Promise.all(
    PASSES.map(async (pass) => ({ pass, files: await collectFiles(pass, filters) }))
  );
  const runnable = planned.filter(({ files }) => files.length > 0);

  if (runnable.length === 0) {
    console.error(`No test files match: ${filters.join(", ")}`);
    return 1;
  }
  if (flags.includes("--watch") && runnable.length > 1) {
    console.error("--watch needs filters that select only .test.ts or only .test.tsx files.");
    return 1;
  }

  let exitCode = 0;
  for (const { pass, files } of runnable) {
    const code = await runPass(pass, files, flags);
    if (code !== 0) exitCode = code;
  }
  return exitCode;
}

process.exit(await main());
