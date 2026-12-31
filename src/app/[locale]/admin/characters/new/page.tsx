"use client";

import { useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCharacterForm } from "@/hooks/useCharacterForm";
import { CharacterForm } from "@/components/admin/characters/CharacterForm";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { isDuplicateErrorMessage } from "@/lib/utils/duplicateError";

import type { AdminCharacterFormData } from "@/lib/validations/admin-character-form";
import { Icon } from "@iconify/react";
import { ADMIN_FORM_PAGE } from "@/components/admin/shared/adminLayoutStyles";

export default function NewCharacterPage() {
  const t = useTranslations("admin.characters");
  const router = useRouter();
  const {
    form,
    knownGames,
    knownCharacters,
    availableRoles,
    rememberGame,
    rememberCharacter,
    loadingOptions,
    submitCharacter,
    isSubmitting,
  } = useCharacterForm("create");

  const handleSubmit = useCallback(
    async (data: AdminCharacterFormData) => {
      try {
        await submitCharacter(data);
        toast({ title: t("createPage.success"), variant: "success" });
        setTimeout(() => router.push("/admin/characters"), 500);
      } catch (err) {
        const message = err instanceof Error ? err.message : t("createPage.errorGeneric");
        const isDuplicate = isDuplicateErrorMessage(message);

        toast({
          title: isDuplicate ? t("createPage.errorDuplicate") : message,
          variant: "destructive",
        });
      }
    },
    [submitCharacter, router, t]
  );

  return (
    <div className={ADMIN_FORM_PAGE}>
      <div className="mb-6 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/admin/characters")}>
          <Icon icon="fa:arrow-left" className="mr-1 h-3 w-3" />
          {t("form.backToList")}
        </Button>
        <h1 className="neon-text text-2xl font-bold text-gray-900 dark:text-white">
          {t("createPage.title")}
        </h1>
      </div>

      <div>
        <CharacterForm
          mode="create"
          form={form}
          knownGames={knownGames}
          knownCharacters={knownCharacters}
          availableRoles={availableRoles}
          onRememberGame={rememberGame}
          onRememberCharacter={rememberCharacter}
          loadingOptions={loadingOptions}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
        />
      </div>
    </div>
  );
}
