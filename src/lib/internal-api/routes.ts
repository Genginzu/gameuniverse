import type { NextRequest } from "next/server";

type RouteParams = Record<string, string>;

export interface InternalRouteModule {
  GET: (request: NextRequest, context: { params: Promise<RouteParams> }) => Promise<Response>;
}

interface InternalRoute {
  pattern: RegExp;
  keys: string[];
  load: () => Promise<InternalRouteModule>;
}

const loose = (module: unknown) => module as InternalRouteModule;

/**
 * Public GET routes that server code reads in-process instead of over HTTP.
 * Order matters: static segments (`/trending`) come before `[slug]`.
 */
const INTERNAL_ROUTES: InternalRoute[] = [
  {
    pattern: /^\/api\/home$/,
    keys: [],
    load: async () => loose(await import("@/app/api/home/route")),
  },
  {
    pattern: /^\/api\/games$/,
    keys: [],
    load: async () => loose(await import("@/app/api/games/route")),
  },
  {
    pattern: /^\/api\/games\/trending$/,
    keys: [],
    load: async () => loose(await import("@/app/api/games/trending/route")),
  },
  {
    pattern: /^\/api\/games\/upcoming$/,
    keys: [],
    load: async () => loose(await import("@/app/api/games/upcoming/route")),
  },
  {
    pattern: /^\/api\/games\/([^/]+)$/,
    keys: ["slug"],
    load: async () => loose(await import("@/app/api/games/[slug]/route")),
  },
  {
    pattern: /^\/api\/characters$/,
    keys: [],
    load: async () => loose(await import("@/app/api/characters/route")),
  },
  {
    pattern: /^\/api\/characters\/([^/]+)$/,
    keys: ["slug"],
    load: async () => loose(await import("@/app/api/characters/[slug]/route")),
  },
  {
    pattern: /^\/api\/franchises$/,
    keys: [],
    load: async () => loose(await import("@/app/api/franchises/route")),
  },
  {
    pattern: /^\/api\/franchises\/([^/]+)$/,
    keys: ["slug"],
    load: async () => loose(await import("@/app/api/franchises/[slug]/route")),
  },
  {
    pattern: /^\/api\/esport\/live$/,
    keys: [],
    load: async () => loose(await import("@/app/api/esport/live/route")),
  },
  {
    pattern: /^\/api\/esport\/results$/,
    keys: [],
    load: async () => loose(await import("@/app/api/esport/results/route")),
  },
  {
    pattern: /^\/api\/esport\/tournaments$/,
    keys: [],
    load: async () => loose(await import("@/app/api/esport/tournaments/route")),
  },
  {
    pattern: /^\/api\/esport\/teams$/,
    keys: [],
    load: async () => loose(await import("@/app/api/esport/teams/route")),
  },
  {
    pattern: /^\/api\/esport\/teams\/([^/]+)$/,
    keys: ["id"],
    load: async () => loose(await import("@/app/api/esport/teams/[id]/route")),
  },
  {
    pattern: /^\/api\/esport\/players$/,
    keys: [],
    load: async () => loose(await import("@/app/api/esport/players/route")),
  },
  {
    pattern: /^\/api\/esport\/players\/([^/]+)$/,
    keys: ["id"],
    load: async () => loose(await import("@/app/api/esport/players/[id]/route")),
  },
  {
    pattern: /^\/api\/posts\/tags\/([^/]+)$/,
    keys: ["tag"],
    load: async () => loose(await import("@/app/api/posts/tags/[tag]/route")),
  },
  {
    pattern: /^\/api\/players$/,
    keys: [],
    load: async () => loose(await import("@/app/api/players/route")),
  },
  {
    pattern: /^\/api\/players\/([^/]+)$/,
    keys: ["id"],
    load: async () => loose(await import("@/app/api/players/[id]/route")),
  },
];

export interface ResolvedInternalRoute {
  load: InternalRoute["load"];
  params: RouteParams;
}

/** Matches a pathname to its route module and decoded dynamic params. */
export function resolveInternalRoute(pathname: string): ResolvedInternalRoute | null {
  for (const route of INTERNAL_ROUTES) {
    const match = pathname.match(route.pattern);
    if (!match) continue;
    const params = Object.fromEntries(
      route.keys.map((key, index) => [key, decodeURIComponent(match[index + 1])])
    );
    return { load: route.load, params };
  }
  return null;
}
