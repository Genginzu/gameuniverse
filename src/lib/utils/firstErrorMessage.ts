/**
 * First message found in a react-hook-form error node.
 *
 * Array fields keep item errors at their index (`positivePoints[0].message`)
 * and list-level errors on the node or its `root`, so reading only
 * `error.message` misses an invalid item and the form fails silently.
 */
export function firstErrorMessage(node: unknown): string | undefined {
  if (!node || typeof node !== "object") return undefined;

  const record = node as { message?: unknown; root?: unknown };
  if (typeof record.message === "string" && record.message.length > 0) return record.message;

  const rootMessage = firstErrorMessage(record.root);
  if (rootMessage) return rootMessage;

  if (Array.isArray(node)) {
    for (const item of node) {
      const itemMessage = firstErrorMessage(item);
      if (itemMessage) return itemMessage;
    }
  }
  return undefined;
}
