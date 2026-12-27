"use client";

/**
 * Section "Expansions" : DLC + extensions.
 * Heading au-dessus, cards 3 cols : jaquette zoomable + meta date + nom + résumé.
 */

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SpotlightCard } from "@/components/shared/SpotlightCard";
import { KickerLabel } from "@/components/shared/KickerLabel";
import type { GameDetails, GameDlcExtension, GameMediaViewerItem } from "@/types/game";
import { accentRich } from "../utils/accent-rich";
import { MediaLightbox } from "./MediaLightbox";
import { ZoomableCover } from "./ZoomableCover";

interface DlcSectionProps {
  game: GameDetails;
  locale: string;
}

function buildCoverItems(dlc: GameDlcExtension[]): GameMediaViewerItem[] {
  return dlc.flatMap((item): GameMediaViewerItem[] =>
    item.coverImageUrl
      ? [{ kind: "image", id: item.id, url: item.coverImageUrl, alt: item.name }]
      : []
  );
}

export function DlcSection({ game, locale }: DlcSectionProps) {
  const tEd = useTranslations("gameDetails.editorial");
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const dlc = game.dlcExtensions ?? [];
  if (dlc.length === 0) return null;

  const coverItems = buildCoverItems(dlc);
  const openCover = (itemId: string) =>
    setViewerIndex(coverItems.findIndex((cover) => cover.id === itemId));
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <section className="editorial-game-detail-section editorial-game-detail-section--tight">
      <div className="flex flex-col gap-8">
        <div className="editorial-game-detail-section-heading">
          <KickerLabel className="mb-3">09 — {tEd("sections.expansions")}</KickerLabel>
          <h2>{tEd.rich("sections.expansionsTitle", accentRich)}</h2>
        </div>
        <div className="editorial-game-detail-card-grid editorial-game-detail-card-grid--three">
          {dlc.map((item) => (
            <SpotlightCard key={item.id} className="editorial-game-detail-cover-card">
              {item.coverImageUrl && (
                <ZoomableCover
                  src={item.coverImageUrl}
                  alt={item.name}
                  label={tEd("mediaViewer.openCover", { title: item.name })}
                  onOpen={() => openCover(item.id)}
                >
                  <div className="editorial-game-detail-cover-card-meta">
                    {item.releaseDate && (
                      <KickerLabel className="text-white/80">
                        {dateFormatter.format(new Date(item.releaseDate))}
                      </KickerLabel>
                    )}
                    <p className="editorial-game-detail-cover-card-title mt-1">{item.name}</p>
                  </div>
                </ZoomableCover>
              )}
              {item.summary && (
                <div className="editorial-game-detail-cover-card-body">
                  <p className="editorial-game-detail-cover-card-text">{item.summary}</p>
                </div>
              )}
            </SpotlightCard>
          ))}
        </div>
      </div>
      {viewerIndex !== null && viewerIndex >= 0 && (
        <MediaLightbox
          items={coverItems}
          index={viewerIndex}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}
    </section>
  );
}