import { NextIntlClientProvider, hasLocale, type AbstractIntlMessages } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { pickClientMessages } from "@/i18n/client-messages";
import type { Metadata, Viewport } from "next";
import { AuthErrorHandler } from "@/components/auth/AuthErrorHandler";
import { AccountDeletionGate } from "@/components/auth/AccountDeletionGate";
import { ErrorProvider } from "@/components/providers/ErrorProvider";
import { SWRProvider } from "@/components/providers/SWRProvider";
import { CookieConsentProvider } from "@/components/providers/CookieConsentProvider";
import { ConsentGatedAnalytics } from "@/components/legal/ConsentGatedAnalytics";
import { JsonLd } from "@/components/shared/JsonLd";
import { BRAND_COLORS } from "@/lib/utils/brand-colors";
import { getSiteUrl } from "@/lib/utils/siteUrl";

const LOCALE_MAP: Record<string, string> = { fr: "fr_FR", en: "en_US" };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: "Gamers Universe", template: "%s | Gamers Universe" },
    description: t("description"),
    keywords: t("keywords"),
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: "Gamers Universe",
      locale: LOCALE_MAP[locale] ?? "fr_FR",
    },
    twitter: { card: "summary_large_image" },
    alternates: {
      canonical: `/${locale}`,
      languages: { fr: "/fr", en: "/en" },
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: BRAND_COLORS.neutral[950] },
  ],
};

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;

  // Ensure that the incoming `locale` is valid
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);

  // Only what the layout itself renders client-side: each route section
  // nests its own scoped provider (src/i18n/client-namespaces.ts).
  const messages = pickClientMessages((await getMessages()) as AbstractIntlMessages, "root");

  return (
    <ErrorProvider>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "Gamers Universe",
          url: getSiteUrl(),
          logo: `${getSiteUrl()}/icon.png`,
        }}
      />
      <NextIntlClientProvider locale={locale} messages={messages}>
        <CookieConsentProvider>
          <SWRProvider>
            <AuthErrorHandler />
            <AccountDeletionGate />
            {children}
          </SWRProvider>
          <ConsentGatedAnalytics />
        </CookieConsentProvider>
      </NextIntlClientProvider>
    </ErrorProvider>
  );
}
