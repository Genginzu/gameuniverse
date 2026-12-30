"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { useGameForm } from "@/hooks/useGameForm";
import { GameForm } from "@/components/admin/games/GameForm";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { isDuplicateErrorMessage } from "@/lib/utils/duplicateError";
import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import type { GameDuplicateOrigin, GameDuplicateSource } from "@/types/admin-games";
import { ADMIN_FORM_PAGE } from "@/components/admin/shared/adminLayoutStyles";
import { DuplicateSourceNotice } from "./DuplicateSourceNotice";

interface NewGameFormProps {
  /** Game being duplicated; absent = blank creation form. */
  duplicate?: { origin: GameDuplicateOrigin; source: GameDuplicateSource };
}

/** Creation page body: blank, or pre-filled from a duplicated game. */
export function NewGameForm({ duplicate }: NewGameFormProps) {
  const t = useTranslations("admin.games");
  const router = useRouter();
  // Id the game is created with, so images can be uploaded to `games/<id>/` before it exists.
  const [draftGameId] = useState(() => crypto.randomUUID());
  const { form, companies, submitGame, isSubmitting, ...options } = useGameForm(
    "create",
    duplicate?.source.formData,
    draftGameId
  );

  const sourceCompanies = duplicate?.source.companies;
  const mergedCompanies = useMemo(() => {
    if (!sourceCompanies?.length) return companies;
    const known = new Set(companies.map((company) => company.id));
    return [...companies, ...sourceCompanies.filter((company) => !known.has(company.id))];
  }, [companies, sourceCompanies]);

  const handleSubmit = useCallback(
    async (data: AdminGameFormData) => {
      try {
        await submitGame(data);
        toast({ title: t("createPage.success"), variant: "success" });
        setTimeout(() => router.push("/admin/games"), 500);
      } catch (err) {
        const message = err instanceof Error ? err.message : t("createPage.errorGeneric");
        toast({
          title: isDuplicateErrorMessage(message) ? t("createPage.errorDuplicate") : message,
          variant: "destructive",
        });
      }
    },
    [submitGame, router, t]
  );

  return (
    <div className={ADMIN_FORM_PAGE}>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/admin/games")}>
          <Icon icon="fa:arrow-left" className="mr-1 h-3 w-3" />
          {t("form.backToList")}
        </Button>
        <h1 className="neon-text text-2xl font-bold text-gray-900 dark:text-white">
          {duplicate ? t("createPage.duplicateTitle") : t("createPage.title")}
        </h1>
      </div>

      {duplicate && (
        <DuplicateSourceNotice origin={duplicate.origin} title={duplicate.source.sourceTitle} />
      )}

      <GameForm
        mode="create"
        form={form}
        companies={mergedCompanies}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        imageFolderId={draftGameId}
        genres={options.genres}
        ratings={options.ratings}
        contentDescriptors={options.contentDescriptors}
        supportedLanguages={options.supportedLanguages}
        stores={options.stores}
        currencies={options.currencies}
        platforms={options.platforms}
        gamePlatforms={options.gamePlatforms}
        loadingOptions={options.loadingOptions}
      />
    </div>
  );
}
