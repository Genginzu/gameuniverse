/**
 * Computes which translation namespaces each route section sends to the
 * browser, by walking the import graph of its route files and collecting the
 * namespaces passed to `useTranslations`.
 *
 *   bun scripts/dev/i18n-client-namespaces.ts          # print the map
 *   bun scripts/dev/i18n-client-namespaces.ts --write  # regenerate src/i18n/client-namespaces.ts
 *
 * Run it with --write after adding a `useTranslations("…")` call or a route
 * section. `src/i18n/__tests__/client-namespaces.test.ts` fails until then.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROUTE_FILE = /^(page|layout|loading|error|not-found|template|default)\.tsx$/;
const ROOT_ROUTE_FILES = [
  "layout.tsx",
  "error.tsx",
  "not-found.tsx",
  "loading.tsx",
  "template.tsx",
];
const ROOT_SCOPE = "root";
const HOME_SCOPE = "home";
/** Admin pages are dynamic and receive every namespace (no ISR cost). */
export const ALL_MESSAGES_SCOPES = new Set(["admin"]);
/** Namespaces resolved at runtime (`EntityCard` default, error boundaries). */
const ALWAYS_INCLUDED = ["common", "errors"];

const IMPORT_SPECIFIER =
  /^\s*(?:import|export)\s+(?!type\s)[^'"]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|^\s*import\s*["']([^"']+)["']/gm;
const LITERAL_NAMESPACE = /useTranslations\(\s*["']([^"']+)["']\s*\)/g;
const TRANSLATIONS_ALIAS = /\buseTranslations\s+as\s+(\w+)/g;
const ROOT_NAMESPACE_CALL = /useTranslations\(\s*\)/;
const DOTTED_LITERAL = /["'`]([a-zA-Z]+)\./g;
const NAMESPACE_PROP = /translationNamespace\s*[:=]\s*["']([^"']+)["']/g;

interface FileInfo {
  imports: string[];
  namespaces: Set<string>;
}

export interface ClientNamespaceAnalysis {
  scopes: Record<string, string[]>;
  knownNamespaces: string[];
}

function createAnalyzer(srcDir: string, knownNamespaces: Set<string>) {
  const cache = new Map<string, FileInfo>();

  function resolveImport(specifier: string, fromFile: string): string | null {
    let base: string;
    if (specifier.startsWith("@/")) base = join(srcDir, specifier.slice(2));
    else if (specifier.startsWith(".")) base = resolve(dirname(fromFile), specifier);
    else return null;
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      join(base, "index.ts"),
      join(base, "index.tsx"),
    ];
    return (
      candidates.find((c) => existsSync(c) && statSync(c).isFile() && /\.tsx?$/.test(c)) ?? null
    );
  }

  function readFileInfo(file: string): FileInfo {
    const cached = cache.get(file);
    if (cached) return cached;
    const text = readFileSync(file, "utf8");
    const imports: string[] = [];
    for (const match of text.matchAll(IMPORT_SPECIFIER)) {
      const resolved = resolveImport(match[1] ?? match[2] ?? match[3], file);
      if (resolved) imports.push(resolved);
    }
    const namespaces = new Set<string>();
    const addTopLevel = (namespace: string) => {
      const topLevel = namespace.split(".")[0];
      if (knownNamespaces.has(topLevel)) namespaces.add(topLevel);
    };
    for (const match of text.matchAll(LITERAL_NAMESPACE)) addTopLevel(match[1]);
    for (const alias of text.matchAll(TRANSLATIONS_ALIAS)) {
      const aliasCall = new RegExp(`\\b${alias[1]}\\(\\s*["']([^"']+)["']\\s*\\)`, "g");
      for (const match of text.matchAll(aliasCall)) addTopLevel(match[1]);
    }
    for (const match of text.matchAll(NAMESPACE_PROP)) addTopLevel(match[1]);
    if (ROOT_NAMESPACE_CALL.test(text)) {
      for (const match of text.matchAll(DOTTED_LITERAL)) addTopLevel(match[1]);
    }
    const info = { imports, namespaces };
    cache.set(file, info);
    return info;
  }

  return function collectNamespaces(entries: string[]): Set<string> {
    const visited = new Set<string>();
    const namespaces = new Set<string>(ALWAYS_INCLUDED);
    const stack = [...entries];
    while (stack.length > 0) {
      const file = stack.pop()!;
      if (visited.has(file)) continue;
      visited.add(file);
      const info = readFileInfo(file);
      info.namespaces.forEach((namespace) => namespaces.add(namespace));
      stack.push(...info.imports);
    }
    return namespaces;
  };
}

function listRouteFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return listRouteFiles(path);
    return ROUTE_FILE.test(entry.name) ? [path] : [];
  });
}

export function analyzeClientNamespaces(projectRoot: string): ClientNamespaceAnalysis {
  const srcDir = join(projectRoot, "src");
  const localeDir = join(srcDir, "app", "[locale]");
  const messages = JSON.parse(readFileSync(join(srcDir, "messages", "fr.json"), "utf8"));
  const knownNamespaces = new Set(Object.keys(messages));
  const collect = createAnalyzer(srcDir, knownNamespaces);
  const sorted = (set: Set<string>) => [...set].sort();

  const scopes: Record<string, string[]> = {
    [ROOT_SCOPE]: sorted(
      collect(ROOT_ROUTE_FILES.map((f) => join(localeDir, f)).filter((f) => existsSync(f)))
    ),
    [HOME_SCOPE]: sorted(collect([join(localeDir, "page.tsx")])),
  };
  for (const entry of readdirSync(localeDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || ALL_MESSAGES_SCOPES.has(entry.name)) continue;
    scopes[entry.name] = sorted(collect(listRouteFiles(join(localeDir, entry.name))));
  }
  return { scopes, knownNamespaces: sorted(knownNamespaces) };
}

function renderModule(scopes: Record<string, string[]>): string {
  const body = Object.entries(scopes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scope, namespaces]) => `  ${JSON.stringify(scope)}: ${JSON.stringify(namespaces)},`)
    .join("\n");
  return `// Generated by scripts/dev/i18n-client-namespaces.ts --write. Do not edit by hand.
// Translation namespaces sent to the browser for each route section.

export const CLIENT_NAMESPACES = {
${body}
} as const satisfies Record<string, readonly string[]>;

export type ClientMessagesScope = keyof typeof CLIENT_NAMESPACES;
`;
}

if (import.meta.main) {
  const projectRoot = resolve(import.meta.dir, "..", "..");
  const { scopes } = analyzeClientNamespaces(projectRoot);
  if (process.argv.includes("--write")) {
    const target = join(projectRoot, "src", "i18n", "client-namespaces.ts");
    writeFileSync(target, renderModule(scopes));
    Bun.spawnSync(["bun", "fmt", target], { cwd: projectRoot });
    console.log(`Wrote ${relative(projectRoot, target)} (${Object.keys(scopes).length} scopes)`);
  } else {
    console.log(JSON.stringify(scopes, null, 2));
  }
}
