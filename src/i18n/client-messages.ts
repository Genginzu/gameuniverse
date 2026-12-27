import type { AbstractIntlMessages } from "next-intl";
import { CLIENT_NAMESPACES, type ClientMessagesScope } from "@/i18n/client-namespaces";

export type MessagesScope = ClientMessagesScope;

/**
 * Keeps only the namespaces a route section renders client-side. The full
 * dictionary is ~235 KB and was serialized into every page (HTML + RSC),
 * which drove the Vercel ISR write and origin transfer quotas.
 */
export function pickClientMessages(
  messages: AbstractIntlMessages,
  scope: MessagesScope
): AbstractIntlMessages {
  const namespaces: readonly string[] = CLIENT_NAMESPACES[scope];
  return Object.fromEntries(
    namespaces
      .filter((namespace) => namespace in messages)
      .map((namespace) => [namespace, messages[namespace]])
  );
}
