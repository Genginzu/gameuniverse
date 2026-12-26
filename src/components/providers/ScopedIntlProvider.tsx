import type { ReactNode } from "react";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { pickClientMessages, type MessagesScope } from "@/i18n/client-messages";

interface ScopedIntlProviderProps {
  locale: string;
  scope: MessagesScope;
  children: ReactNode;
}

/**
 * Client translation provider limited to the namespaces of one route section
 * (see `src/i18n/client-namespaces.ts`). A nested provider replaces its parent
 * messages, so each section receives its complete list.
 */
export async function ScopedIntlProvider({ locale, scope, children }: ScopedIntlProviderProps) {
  // Layouts and pages render in parallel: each one enables static rendering.
  setRequestLocale(locale);
  const messages = (await getMessages({ locale })) as AbstractIntlMessages;

  return (
    <NextIntlClientProvider locale={locale} messages={pickClientMessages(messages, scope)}>
      {children}
    </NextIntlClientProvider>
  );
}

interface ScopedLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

/** Route section layout that only wraps its pages in a scoped provider. */
export function createScopedLayout(scope: MessagesScope) {
  return async function ScopedLayout({ children, params }: ScopedLayoutProps) {
    const { locale } = await params;
    return (
      <ScopedIntlProvider locale={locale} scope={scope}>
        {children}
      </ScopedIntlProvider>
    );
  };
}
