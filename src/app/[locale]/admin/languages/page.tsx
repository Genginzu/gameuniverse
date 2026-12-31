import { AdminLanguagesContent } from "@/components/admin/languages/AdminLanguagesContent";
import { listSiteLocales } from "@/lib/services/siteLocaleService";

export default async function AdminLanguagesPage() {
  const siteLocales = await listSiteLocales();
  return <AdminLanguagesContent siteLocales={siteLocales} />;
}
