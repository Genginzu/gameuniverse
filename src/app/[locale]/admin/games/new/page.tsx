"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { NewGameForm } from "@/components/admin/games/NewGameForm";
import { AdminFormSkeleton } from "@/components/admin/shared/AdminFormSkeleton";
import { ADMIN_FORM_PAGE } from "@/components/admin/shared/adminLayoutStyles";
import { useGameDuplicateSource } from "@/hooks/useGameDuplicateSource";
import type { GameDuplicateOrigin } from "@/types/admin-games";

/** `?duplicate=<game uuid>` or `?igdb=<IGDB id>`; anything else = blank form. */
function parseOrigin(params: URLSearchParams): GameDuplicateOrigin | null {
  const localId = params.get("duplicate");
  if (localId) return { kind: "local", id: localId };
  const igdbId = Number(params.get("igdb"));
  return Number.isInteger(igdbId) && igdbId > 0 ? { kind: "igdb", id: igdbId } : null;
}

function NewGamePageContent() {
  const t = useTranslations("admin.games.createPage");
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const origin = useMemo(() => parseOrigin(new URLSearchParams(query)), [query]);
  const { source, loading, failed } = useGameDuplicateSource(origin);

  if (!origin) return <NewGameForm />;
  if (loading) return <AdminFormSkeleton showHeroBanner tabs={13} fields={5} />;
  if (failed || !source) {
    return (
      <div className={ADMIN_FORM_PAGE}>
        <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-800 dark:bg-red-900/20">
          <p className="text-red-600 dark:text-red-400">{t("duplicateLoadError")}</p>
        </div>
      </div>
    );
  }

  return <NewGameForm key={query} duplicate={{ origin, source }} />;
}

export default function NewGamePage() {
  return (
    <Suspense fallback={<AdminFormSkeleton showHeroBanner tabs={13} fields={5} />}>
      <NewGamePageContent />
    </Suspense>
  );
}
