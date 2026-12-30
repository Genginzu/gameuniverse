"use client";

import type { GameFormTabProps } from "@/types/admin-games";
import { MediaListSection } from "./GameFormMediaListSection";
import { GameFormImageUrlField } from "./GameFormImageUrlField";

const emptyScreenshot = (url: string, displayOrder: number) => ({
  url,
  alt_text: "",
  caption: "",
  display_order: displayOrder,
  is_featured: false,
});

const emptyArtwork = (url: string, displayOrder: number) => ({
  ...emptyScreenshot(url, displayOrder),
  artwork_type: "",
});

export function GameFormImagesTab(props: GameFormTabProps) {
  const { form } = props;

  const addScreenshots = (urls: string[]) => {
    const current = form.getValues("screenshots");
    form.setValue(
      "screenshots",
      [...current, ...urls.map((url, i) => emptyScreenshot(url, current.length + i))],
      { shouldDirty: true }
    );
  };

  const addArtworks = (urls: string[]) => {
    const current = form.getValues("artwork");
    form.setValue(
      "artwork",
      [...current, ...urls.map((url, i) => emptyArtwork(url, current.length + i))],
      { shouldDirty: true }
    );
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-6 sm:grid-cols-2">
        <GameFormImageUrlField
          {...props}
          name="cover_image_url"
          kind="cover"
          trackableField="cover_image"
          labelKey="coverImage"
          placeholderKey="coverImagePlaceholder"
          previewClassName="h-96"
        />
        <GameFormImageUrlField
          {...props}
          name="background_image_url"
          kind="background"
          trackableField="background_image"
          labelKey="backgroundImage"
          placeholderKey="backgroundImagePlaceholder"
          previewClassName="h-[360px]"
        />
      </div>

      <MediaListSection
        {...props}
        fieldName="screenshots"
        trackableField="screenshots"
        uploadKind="screenshot"
        titleKey="screenshots"
        fallbackTitle="Captures d'écran"
        addKey="addScreenshot"
        emptyKey="noScreenshots"
        fallbackEmpty="Aucune capture d'écran"
        onAdd={() => addScreenshots([""])}
        onUploaded={addScreenshots}
      />

      <MediaListSection
        {...props}
        fieldName="artwork"
        trackableField="artworks"
        uploadKind="artwork"
        titleKey="artwork"
        fallbackTitle="Illustrations"
        addKey="addArtwork"
        emptyKey="noArtwork"
        fallbackEmpty="Aucune illustration"
        onAdd={() => addArtworks([""])}
        onUploaded={addArtworks}
      />
    </div>
  );
}
