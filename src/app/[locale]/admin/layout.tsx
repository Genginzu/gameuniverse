import { AdminLayout } from "@/components/layout/admin/AdminLayout";
import { ScopedIntlProvider } from "@/components/providers/ScopedIntlProvider";

// Admin pages are fully dynamic — no ISR/static generation needed
export const dynamic = "force-dynamic";

interface AdminLayoutPageProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export default async function AdminLayoutPage({ children, params }: AdminLayoutPageProps) {
  const { locale } = await params;
  return (
    <ScopedIntlProvider locale={locale} scope="admin">
      <AdminLayout>{children}</AdminLayout>
    </ScopedIntlProvider>
  );
}
