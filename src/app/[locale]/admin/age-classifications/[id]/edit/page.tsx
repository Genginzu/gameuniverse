"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { useAdminEntityForm } from "@/hooks/useAdminEntityForm";
import { ratingSystemForm } from "@/lib/admin-resource/forms/ageClassificationForms";
import { RatingSystemForm } from "@/components/admin/age-classifications/RatingSystemForm";
import { RatingsTab } from "@/components/admin/age-classifications/RatingsTab";
import { DescriptorsTab } from "@/components/admin/age-classifications/DescriptorsTab";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { toast } from "@/hooks/use-toast";

import type { RatingSystemFormData } from "@/lib/validations/admin-rating-system-form";
import { Icon } from "@iconify/react";
import { ADMIN_FORM_PAGE } from "@/components/admin/shared/adminLayoutStyles";

type TabId = "info" | "ratings" | "descriptors";

interface RatingSystemApiResponse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  country_codes: string[];
  website_url: string | null;
}

/** Inner form component — mounts only when initialData is ready */
function EditSystemForm({
  systemId,
  initialData,
}: {
  systemId: string;
  initialData: RatingSystemFormData;
}) {
  const t = useTranslations("admin.ageClassifications");
  const router = useRouter();
  const {
    form,
    submit: submitRatingSystem,
    isSubmitting,
  } = useAdminEntityForm(ratingSystemForm, "edit", {
    id: systemId,
    initialData,
  });

  const handleSubmit = useCallback(
    async (data: RatingSystemFormData) => {
      try {
        await submitRatingSystem(data);
        toast({ title: t("toast.systemUpdated"), variant: "success" });
        setTimeout(() => router.push("/admin/age-classifications"), 500);
      } catch (err) {
        const message = err instanceof Error ? err.message : t("toast.createError");
        toast({ title: message, variant: "destructive" });
      }
    },
    [submitRatingSystem, router, t]
  );

  return (
    <RatingSystemForm mode="edit" form={form} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
  );
}

export default function EditRatingSystemPage() {
  const t = useTranslations("admin.ageClassifications");
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const systemId = params.id;

  const TABS: { id: TabId; label: string }[] = useMemo(
    () => [
      { id: "info", label: t("tabs.info") },
      { id: "ratings", label: t("tabs.ratings") },
      { id: "descriptors", label: t("tabs.descriptors") },
    ],
    [t]
  );

  const [activeTab, setActiveTab] = useState<TabId>("info");
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<TabId>>(
    () => new Set<TabId>(["info"])
  );
  const openTab = useCallback((tab: TabId) => {
    setActiveTab(tab);
    setVisitedTabs((previous) => (previous.has(tab) ? previous : new Set([...previous, tab])));
  }, []);
  const [initialData, setInitialData] = useState<RatingSystemFormData | undefined>(undefined);
  const [systemName, setSystemName] = useState("");
  const [loadingSystem, setLoadingSystem] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadSystem = async () => {
      try {
        const res = await fetch(`/api/admin/age-classifications/${encodeURIComponent(systemId)}`);
        if (!res.ok) {
          if (res.status === 404) {
            if (mounted) {
              toast({ title: t("toast.systemNotFound"), variant: "destructive" });
              router.push("/admin/age-classifications");
            }
            return;
          }
          if (mounted) setLoadError(t("loadError"));
          return;
        }
        const json: { ratingSystem: RatingSystemApiResponse } = await res.json();
        if (mounted) {
          setSystemName(json.ratingSystem.name);
          setInitialData({
            code: json.ratingSystem.code,
            name: json.ratingSystem.name,
            description: json.ratingSystem.description ?? "",
            country_codes: json.ratingSystem.country_codes ?? [],
            website_url: json.ratingSystem.website_url ?? "",
          });
        }
      } catch {
        if (mounted) setLoadError(t("loadError"));
      } finally {
        if (mounted) setLoadingSystem(false);
      }
    };

    loadSystem();
    return () => {
      mounted = false;
    };
  }, [systemId, router, t]);

  if (loadingSystem) {
    return (
      <div className="flex flex-1 items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <LoadingSpinner size="lg" />
          <span className="text-gray-500 dark:text-gray-400">{t("loading")}</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={ADMIN_FORM_PAGE}>
        <div className="mb-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/admin/age-classifications")}
          >
            <Icon icon="fa:arrow-left" className="mr-1 h-3 w-3" />
            {t("backToList")}
          </Button>
        </div>
        <div className="mx-auto max-w-2xl">
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-800 dark:bg-red-900/20">
            <p className="text-red-600 dark:text-red-400">{loadError}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={ADMIN_FORM_PAGE}>
      <div className="mb-2">
        <Button variant="ghost" size="sm" onClick={() => router.push("/admin/age-classifications")}>
          <Icon icon="fa:arrow-left" className="mr-1 h-3 w-3" />
          {t("backToList")}
        </Button>
      </div>

      <h1 className="neon-text mb-6 text-2xl font-bold text-gray-900 dark:text-white">
        {t("editSystem", { name: systemName })}
      </h1>

      {/* Tab navigation */}
      <nav className="mb-6 flex gap-1 rounded-xl border border-gray-200/60 bg-white p-1 shadow-xs dark:border-gray-700/40 dark:bg-gray-800/60">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => openTab(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Tabs stay mounted once visited so switching tabs keeps unsaved input. */}
      <div hidden={activeTab !== "info"}>
        {initialData && <EditSystemForm systemId={systemId} initialData={initialData} />}
      </div>

      {visitedTabs.has("ratings") && (
        <div hidden={activeTab !== "ratings"}>
          <RatingsTab ratingSystemId={systemId} />
        </div>
      )}

      {visitedTabs.has("descriptors") && (
        <div hidden={activeTab !== "descriptors"}>
          <DescriptorsTab ratingSystemId={systemId} />
        </div>
      )}
    </div>
  );
}
