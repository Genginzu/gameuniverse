import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Server-rendered 403 for signed-in users without the admin or contributor role. */
export async function AdminForbidden({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "admin" });

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 dark:text-white">403</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">{t("forbidden")}</p>
        <Button asChild className="mt-4">
          <Link href="/profile">{t("backToDashboard")}</Link>
        </Button>
      </div>
    </div>
  );
}
