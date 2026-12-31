"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { useAdminResource } from "@/hooks/useAdminResource";
import type { UsePlayerAchievementManagerReturn } from "@/hooks/usePlayerAchievementManager";
import { achievementCatalogResource } from "@/lib/admin-resource/resources/achievements";
import { actionFailureOf, localizedAchievementName } from "@/lib/utils/playerAchievementAction";
import type { AdminAchievement } from "@/types/admin-achievements";
import { AssignAchievementDialog } from "./AssignAchievementDialog";
import { PlayerAchievementList } from "./PlayerAchievementList";
import { RevokeAchievementDialog } from "./RevokeAchievementDialog";

interface SelectedPlayerAchievementsProps {
  manager: UsePlayerAchievementManagerReturn;
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useTranslations("adminAchievements.playerManager");
  return (
    <div className="glass-card flex flex-col items-center gap-3 rounded-xl p-8 text-center">
      <Icon icon="fa:exclamation-triangle" className="h-6 w-6 text-red-500" />
      <p className="text-sm text-red-600 dark:text-red-400">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

export function SelectedPlayerAchievements({ manager }: SelectedPlayerAchievementsProps) {
  const t = useTranslations("adminAchievements.playerManager");
  const locale = useLocale();
  const catalog = useAdminResource(achievementCatalogResource);
  const [assignTarget, setAssignTarget] = useState<AdminAchievement | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AdminAchievement | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const playerName = manager.selectedPlayer?.username ?? "";
  const revokedEntry = manager.unlockedAchievements.find(
    (entry) => entry.key === revokeTarget?.key
  );
  const revokeXp = revokedEntry?.xpAwarded ?? revokeTarget?.xpValue ?? 0;

  const handleConfirmAssign = async () => {
    if (!assignTarget) return;
    setIsAssigning(true);
    try {
      await manager.assignAchievement(assignTarget.key);
      toast({ title: t("assignDialog.success"), variant: "success" });
      setAssignTarget(null);
    } catch (error) {
      const already = actionFailureOf(error) === "already_assigned";
      const title = t(already ? "assignDialog.errorAlreadyAssigned" : "assignDialog.errorGeneric");
      toast({ title, variant: "destructive" });
      if (already) setAssignTarget(null);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setIsRevoking(true);
    try {
      await manager.revokeAchievement(revokeTarget.key);
      toast({ title: t("revokeDialog.success"), variant: "success" });
      setRevokeTarget(null);
    } catch (error) {
      const missing = actionFailureOf(error) === "not_assigned";
      const title = t(missing ? "revokeDialog.errorNotAssigned" : "revokeDialog.errorGeneric");
      toast({ title, variant: "destructive" });
      if (missing) setRevokeTarget(null);
    } finally {
      setIsRevoking(false);
    }
  };

  const renderList = () => {
    if (catalog.error) {
      return <LoadError message={t("catalogError")} onRetry={() => void catalog.revalidate()} />;
    }
    if (manager.achievementsError) {
      return <LoadError message={t("loadError")} onRetry={manager.retry} />;
    }
    return (
      <PlayerAchievementList
        achievements={catalog.rows}
        unlocked={manager.unlockedAchievements}
        onAssign={setAssignTarget}
        onRevoke={setRevokeTarget}
        isLoading={catalog.isLoading || manager.achievementsLoading}
      />
    );
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
        {t("playerAchievements", { player: playerName })}
      </h2>
      {renderList()}
      <AssignAchievementDialog
        achievementName={assignTarget ? localizedAchievementName(assignTarget, locale) : ""}
        xpValue={assignTarget?.xpValue ?? 0}
        playerName={playerName}
        isOpen={assignTarget !== null}
        onClose={() => setAssignTarget(null)}
        onConfirm={handleConfirmAssign}
        isAssigning={isAssigning}
      />
      <RevokeAchievementDialog
        achievementName={revokeTarget ? localizedAchievementName(revokeTarget, locale) : ""}
        xpValue={revokeXp}
        playerName={playerName}
        isOpen={revokeTarget !== null}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
        isRevoking={isRevoking}
      />
    </div>
  );
}
