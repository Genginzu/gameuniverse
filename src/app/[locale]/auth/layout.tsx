import type { Metadata } from "next";

import { EditorialShell } from "@/components/layout/editorial/EditorialShell";
import { ScopedIntlProvider } from "@/components/providers/ScopedIntlProvider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface AuthRouteLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

/**
 * Shared shell for every /auth route (sign in, sign up, password reset,
 * email confirmation, errors). Mounting it at the layout level keeps the
 * editorial navigation stable when switching between auth screens.
 */
export default async function AuthRouteLayout({ children, params }: AuthRouteLayoutProps) {
  const { locale } = await params;
  return (
    <ScopedIntlProvider locale={locale} scope="auth">
      <EditorialShell>{children}</EditorialShell>
    </ScopedIntlProvider>
  );
}
