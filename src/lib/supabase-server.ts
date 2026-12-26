import "server-only";
import {
  createServerClient as createSupabaseServerClient,
  type CookieOptions,
} from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { isAnonymousScope } from "./internal-api/anonymousScope";

// Client pour les composants côté serveur
// In Server Components, cookies are read-only. set/remove must be no-ops
// to avoid "Cookies can only be modified in a Server Action or Route Handler" errors.
export const createServerClient = async () => {
  if (isAnonymousScope()) return createAnonymousServerClient();
  const cookieStore = await cookies();

  return createSupabaseServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set() {
          // No-op: cookies are read-only in Server Components
        },
        remove() {
          // No-op: cookies are read-only in Server Components
        },
      },
    }
  );
};

// Client pour les API routes
export const createRouteHandlerClient = async () => {
  if (isAnonymousScope()) return createAnonymousServerClient();
  const cookieStore = await cookies();

  return createSupabaseServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: "", ...options });
        },
      },
    }
  );
};

/**
 * Anonymous client without cookies, for public data in statically rendered
 * routes (sitemap, ISR pages): reading cookies would make them dynamic.
 * RLS applies as for a signed-out visitor. Same client type as the cookie
 * factories, which return it inside `runAsAnonymous`.
 */
export function createAnonymousServerClient() {
  return createSupabaseServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get: () => undefined,
        set() {},
        remove() {},
      },
    }
  );
}
