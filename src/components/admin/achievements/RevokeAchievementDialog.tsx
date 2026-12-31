"use client";

import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LoadingButton } from "@/components/ui/loading-button";

export interface RevokeAchievementDialogProps {
  achievementName: string;
  xpValue: number;
  playerName: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isRevoking: boolean;
}

export function RevokeAchievementDialog({
  achievementName,
  xpValue,
  playerName,
  isOpen,
  onClose,
  onConfirm,
  isRevoking,
}: RevokeAchievementDialogProps) {
  const t = useTranslations("adminAchievements.playerManager.revokeDialog");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isRevoking && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("message", {
              achievement: achievementName,
              player: playerName,
            })}
          </DialogDescription>
        </DialogHeader>

        <p className="text-destructive text-sm font-medium">{t("xpInfo", { xp: xpValue })}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t("durableInfo")}</p>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isRevoking}>
            {t("cancel")}
          </Button>
          <LoadingButton
            variant="destructive"
            onClick={onConfirm}
            loading={isRevoking}
            loadingText={t("revoking")}
          >
            {t("confirm")}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
