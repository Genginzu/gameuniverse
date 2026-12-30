"use client";

import { AppImage } from "@/components/ui/app-image";
import { Input } from "@/components/ui/input";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import type { GameFormTabProps, TrackableField } from "@/types/admin-games";
import type { GameImageKind } from "@/types/upload";
import { IgdbFieldIndicator } from "./IgdbFieldIndicator";
import { GameImageUploadButton } from "./GameImageUploadButton";

interface GameFormImageUrlFieldProps extends GameFormTabProps {
  name: "cover_image_url" | "background_image_url";
  kind: Extract<GameImageKind, "cover" | "background">;
  trackableField: TrackableField;
  labelKey: string;
  placeholderKey: string;
  previewClassName: string;
}

/** Single image field (cover, background): URL input, upload button and preview. */
export function GameFormImageUrlField({
  form,
  t,
  isIgdbField,
  imageFolderId,
  name,
  kind,
  trackableField,
  labelKey,
  placeholderKey,
  previewClassName,
}: GameFormImageUrlFieldProps) {
  const imageUrl = form.watch(name);

  return (
    <div className="space-y-3">
      <FormField
        control={form.control}
        name={name}
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t(labelKey)}
              {isIgdbField && (
                <IgdbFieldIndicator
                  fieldName={trackableField}
                  isIgdbField={isIgdbField(trackableField)}
                />
              )}
            </FormLabel>
            <FormControl>
              <Input type="url" placeholder={t(placeholderKey)} className="text-base" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <GameImageUploadButton
        gameId={imageFolderId}
        kind={kind}
        onUploaded={([url]) =>
          form.setValue(name, url, { shouldDirty: true, shouldValidate: true })
        }
      />
      {imageUrl && (
        <div
          key={imageUrl}
          className={`relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 ${previewClassName}`}
        >
          <AppImage
            src={imageUrl}
            alt=""
            fill
            unoptimized
            className="object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).parentElement!.style.display = "none";
            }}
          />
        </div>
      )}
    </div>
  );
}
