/**
 * Preload for the "dom" pass of scripts/dev/run-tests.ts (`*.test.tsx` files).
 * `bun test --environment=jsdom` provides the DOM; this file adds jest-dom
 * matchers and mocks the Next.js / next-intl / Iconify modules.
 */

import { expect, vi } from "vitest";
import React from "react";
import * as jestDomMatchers from "@testing-library/jest-dom/matchers";

expect.extend(jestDomMatchers);

// server-only throws outside the react-server condition, which bun test does not set
vi.mock("server-only", () => ({}));

// Mock next/headers
vi.mock("next/headers", () => ({
  cookies: () => ({
    get: () => undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: () => new Map(),
}));

// Mock next/navigation
export const mockRouterPush = vi.fn();
export const mockRouterReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockRouterPush,
    replace: mockRouterReplace,
    prefetch: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  redirect: vi.fn(),
  permanentRedirect: vi.fn(),
  notFound: vi.fn(),
}));

// Mock next/image
vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) =>
    React.createElement("img", { ...props, alt: props.alt || "" }),
}));

// Real Iconify fetches icons over the network; a late response updates state after
// jsdom teardown and fails the run with "window is not defined".
vi.mock("@iconify/react", () => ({
  Icon: ({ icon, className }: { icon: string; className?: string }) =>
    React.createElement("span", { "data-icon": icon, className, "aria-hidden": true }),
}));

// Mock next/link
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", { href, ...props }, children),
}));

// Mock next-intl/navigation — prevents ESM resolution error on next/navigation
vi.mock("next-intl/navigation", () => ({
  createNavigation: () => ({
    Link: ({
      children,
      href,
      ...props
    }: {
      children: React.ReactNode;
      href: string;
    } & React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
      React.createElement("a", { href, ...props }, children),
    redirect: vi.fn(),
    usePathname: () => "/",
    useRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      prefetch: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
    }),
    getPathname: vi.fn(),
  }),
}));

// Mock next-intl
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      placeholder: "Search games...",
      loading: "Loading...",
      noResults: "No results found",
      seeAll: "See all results",
      importing: "Importing...",
      "source.local": "Local",
      "source.igdb": "IGDB",
      previous: "Précédent",
      next: "Suivant",
      page: "Page",
      of: "sur",
      showing: "Affichage",
      results: "résultats",
      heroTitle: "Ma Bibliothèque",
      heroTitleHighlight: "de Jeux",
      heroSubtitle: "Gérez votre collection de jeux",
      "stats.gamesOwned": "Jeux possédés",
      "stats.inLibrary": "dans la bibliothèque",
      "stats.gamesCompleted": "Jeux terminés",
      "stats.completedPercent": "terminés",
      "stats.playTime": "Temps de jeu",
      "stats.totalPlayed": "heures jouées",
      "stats.averageRating": "Note moyenne",
      "stats.yourRatings": "vos notes",
      "empty.title": "Bibliothèque vide",
      "empty.description": "Commencez à ajouter des jeux",
      "empty.noGamesFound": "Aucun jeu trouvé",
      "empty.modifySearch": "Modifiez votre recherche",
      "empty.clearFilters": "Effacer les filtres",
      "empty.exploreGames": "Explorer les jeux",
      loadingError: "Erreur de chargement",
      loadingErrorDescription: "Impossible de charger les jeux",
      filter: "Filtrer",
    };
    return translations[key] || key;
  },
  useLocale: () => "fr",
  useMessages: () => ({}),
  NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => children,
}));
