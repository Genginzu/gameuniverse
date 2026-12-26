import type { AbstractIntlMessages } from "next-intl";
import { CLIENT_NAMESPACES, type ClientMessagesScope } from "@/i18n/client-namespaces";

/** `admin` receives every namespace: its pages are dynamic, so size has no ISR cost. */
export type MessagesScope = ClientMessagesScope | "admin";

/**
 * Keeps only the namespaces a route section renders client-side. The full
 * dictionary is ~190 KB and was serialized into every page (HTML + RSC),
 * which drove the Vercel ISR write and origin transfer quotas.
 */
export function pickClientMessages(
  messages: AbstractIntlMessages,
  scope: MessagesScope
): AbstractIntlMessages {
  if (scope === "admin") {
    return messages;
  }
  const namespaces: readonly string[] = CLIENT_NAMESPACES[scope];
  return Object.fromEntries(
    namespaces
      .filter((namespace) => namespace in messages)
      .map((namespace) => [namespace, messages[namespace]])
  );
}
