"use client";

import { Icon } from "@iconify/react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { AuthType, GamingPlatform, PlatformTranslator } from "@/types/linked-platforms";

interface PlatformEditingRowProps {
  platform: GamingPlatform;
  authType: AuthType;
  editValue: string;
  saving: boolean;
  t: PlatformTranslator;
  onEditValueChange: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

function placeholderKey(platform: GamingPlatform, authType: AuthType): string {
  if (authType === "npsso") return "npssoPlaceholder";
  return platform === "nintendo" ? "friendCodePlaceholder" : "usernamePlaceholder";
}

/** Inline input for a manual username, friend code or PSN NPSSO token. */
export function PlatformEditingRow({
  platform,
  authType,
  editValue,
  saving,
  t,
  onEditValueChange,
  onSave,
  onCancel,
}: PlatformEditingRowProps) {
  return (
    <div className="flex flex-1 items-center gap-2">
      <Input
        value={editValue}
        onChange={(e) => onEditValueChange(e.target.value)}
        placeholder={t(placeholderKey(platform, authType))}
        className="border-editorial-line bg-editorial-2 placeholder:text-editorial-muted focus-visible:border-editorial-accent h-9 flex-1 rounded-md text-base text-white transition-colors hover:border-white/20 focus-visible:ring-0 focus-visible:ring-offset-0"
        onKeyDown={(e) => e.key === "Enter" && onSave()}
        autoFocus
      />
      <Button
        size="sm"
        className="rounded-md"
        onClick={onSave}
        disabled={saving || !editValue.trim()}
      >
        <Icon icon="lucide:check" className="h-4 w-4" />
      </Button>
      <Button size="sm" variant="ghost" className="rounded-md" onClick={onCancel}>
        <Icon icon="lucide:x" className="h-4 w-4" />
      </Button>
    </div>
  );
}
