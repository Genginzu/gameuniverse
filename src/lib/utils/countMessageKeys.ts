type MessageTree = { [key: string]: string | MessageTree };

/** Counts the translated strings (leaves) of a next-intl messages tree. */
export function countMessageKeys(messages: MessageTree): number {
  return Object.values(messages).reduce<number>(
    (total, value) => total + (typeof value === "string" ? 1 : countMessageKeys(value)),
    0
  );
}

export type { MessageTree };
