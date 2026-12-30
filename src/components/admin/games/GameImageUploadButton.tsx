"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useGameImageUpload } from "@/hooks/useGameImageUpload";
import { ALLOWED_MIME_TYPES, type GameImageKind } from "@/types/upload";

interface GameImageUploadButtonProps {
  /** Storage folder id (`games/<id>/`); no id = button hidden. */
  gameId?: string;
  kind: GameImageKind;
  multiple?: boolean;
  onUploaded: (urls: string[]) => void;
}

/** Picks image files and uploads them to the game's storage folder. */
export function GameImageUploadButton({
  gameId,
  kind,
  multiple = false,
  onUploaded,
}: GameImageUploadButtonProps) {
  const t = useTranslations("admin.games.form.imageUpload");
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, uploading, error, enabled } = useGameImageUpload(gameId);

  if (!enabled) return null;

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    const urls = await upload(files, kind);
    if (urls.length > 0) onUploaded(urls);
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_MIME_TYPES.join(",")}
        multiple={multiple}
        className="hidden"
        onChange={handleChange}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 gap-1.5 md:min-h-8"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? (
          <LoadingSpinner size="sm" />
        ) : (
          <Icon icon="mdi:upload" className="h-4 w-4" aria-hidden />
        )}
        {uploading ? t("uploading") : multiple ? t("uploadMany") : t("upload")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t(`errors.${error}`)}
        </p>
      )}
    </div>
  );
}
