"use client";

/**
 * Section "Editions" : versions du jeu (GOTY, Deluxe, etc).
 * Layout : heading magazine au-dessus + grille de cards 3 cols (image + titre + desc).
 */

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SpotlightCard } from "@/components/shared/SpotlightCard";
import { KickerLabel } from "@/components/shared/KickerLabel";
import type { GameDetails, GameMediaViewerItem } from "@/types/game";
import { accentRich } from "../utils/accent-rich";
import { MediaLightbox } from "./MediaLightbox";
import { ZoomableCover } from "./ZoomableCover";

interface VersionsSectionProps {
  game: GameDetails;
}

function buildCoverItems(versions: NonNullable<GameDetails["versions"]>): GameMediaViewerItem[] {
  return versions.flatMap((version): GameMediaViewerItem[] =>
    version.coverImageUrl
      ? [{ kind: "image", id: version.id, url: version.coverImageUrl, alt: version.title }]
      : []
  );
}

export function VersionsSection({ game }: VersionsSectionProps) {
  const tEd = useTranslations("gameDetails.editorial");
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const versions = game.versions ?? [];
  if (versions.length === 0) return null;

  const coverItems = buildCoverItems(versions);
  const openCover = (versionId: string) =>
    setViewerIndex(coverItems.findIndex((item) => item.id === versionId));

  return (
    <section className="editorial-game-detail-section editorial-game-detail-section--tight">
      <div className="flex flex-col gap-8">
        <div className="editorial-game-detail-section-heading">
          <KickerLabel className="mb-3">08 — {tEd("sections.editions")}</KickerLabel>
          <h2>{tEd.rich("sections.editionsTitle", accentRich)}</h2>
        </div>
        <div className="editorial-game-detail-card-grid editorial-game-detail-card-grid--three">
          {versions.map((version) => (
            <SpotlightCard key={version.id} className="editorial-game-detail-cover-card">
              {version.coverImageUrl && (
                <ZoomableCover
                  src={version.coverImageUrl}
                  alt={version.title}
                  label={tEd("mediaViewer.openCover", { title: version.title })}
                  onOpen={() => openCover(version.id)}
                />
              )}
              <div className="editorial-game-detail-cover-card-body">
                <h3 className="editorial-game-detail-cover-card-title">{version.title}</h3>
                {version.description && (
                  <p className="editorial-game-detail-cover-card-text">{version.description}</p>
                )}
              </div>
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