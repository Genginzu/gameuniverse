"use client";

/**
 * Section "Other games of the franchise": games sharing a franchise or an
 * IGDB series with this one, in release order, plus links to the franchise pages.
 */

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { GameCard } from "@/components/games/GameCard";
import { LibraryStatusProvider } from "@/components/providers/LibraryStatusProvider";
import { KickerLabel } from "@/components/shared/KickerLabel";
import { Link } from "@/i18n/navigation";
import type { GameDetails, GameSummary } from "@/types/game";
import type { GameFranchiseLink, RelatedGameCard } from "@/types/game-metadata";
import { accentRich } from "../utils/accent-rich";

const LINK_KIND_ICONS: Record<GameFranchiseLink["kind"], string> = {
  franchise: "mdi:crown-outline",
  series: "mdi:bookshelf",
};

interface FranchiseGamesSectionProps {
  game: GameDetails;
}

function toGameSummary(card: RelatedGameCard): GameSummary {
  return {
    id: card.id,
    slug: card.slug,
    title: card.title,
    coverImage: card.coverImage ?? undefined,
    genres: card.genres,
    developer: card.developer,
    publisher: "",
    metascore: card.metascore ?? undefined,
    releaseDate: card.releaseDate ?? undefined,
  };
}

export function FranchiseGamesSection({ game }: FranchiseGamesSectionProps) {
  const tEd = useTranslations("gameDetails.editorial");
  const franchiseGames = (game.metadata?.franchiseGames ?? []).map(toGameSummary);
  const franchises = game.metadata?.franchises ?? [];

  if (franchiseGames.length === 0) return null;

  return (
    <section className="editorial-game-detail-section editorial-game-detail-section--tight">
      <div className="editorial-game-detail-section-header">
        <div>
          <KickerLabel className="mb-3">14 — {tEd("sections.franchiseGames")}</KickerLabel>
          <h2>{tEd.rich("sections.franchiseGamesTitle", accentRich)}</h2>
        </div>
        {franchises.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {franchises.map((franchise) => (
              <li key={`${franchise.kind}-${franchise.slug}`}>
                <Link
                  href={`/franchises/${franchise.slug}`}
                  className="group border-editorial-line hover:border-editorial-accent hover:text-editorial-accent inline-flex min-h-11 items-center gap-2 rounded-md border px-4 text-sm transition-colors"
                >
                  <Icon icon={LINK_KIND_ICONS[franchise.kind]} className="text-editorial-accent size-4 shrink-0" aria-hidden />
                  <span className="text-editorial-muted group-hover:text-editorial-accent font-mono text-[11px] tracking-widest uppercase">
                    {tEd(`sections.linkKind.${franchise.kind}`)}
                  </span>
                  <span className="bg-editorial-line h-4 w-px" aria-hidden />
                  {tEd("sections.viewFranchise", { name: franchise.name })}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <LibraryStatusProvider gameIds={franchiseGames.map((g) => g.id)}>
        <div className="editorial-game-detail-similar-grid">
          {franchiseGames.map((g) => (
            <GameCard key={g.id} game={g} />
          ))}
        </div>
      </LibraryStatusProvider>
    </section>
  );
}
