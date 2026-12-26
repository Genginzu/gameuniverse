import { AsyncLocalStorage } from "node:async_hooks";

const scope = new AsyncLocalStorage<true>();

/**
 * Runs `task` as a signed-out visitor: inside it, the cookie-based Supabase
 * factories return an anonymous client without reading `cookies()`. Server
 * pages use it to run an API route handler in-process while staying static.
 */
export function runAsAnonymous<T>(task: () => Promise<T>): Promise<T> {
  return scope.run(true, task);
}

export function isAnonymousScope(): boolean {
  return scope.getStore() === true;
}
