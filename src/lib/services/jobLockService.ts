import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";

/** Covers maxDuration (300 s) so a killed lambda frees its lock soon after. */
export const DEFAULT_JOB_LOCK_TTL_SECONDS = 330;

export interface JobLock {
  release(): Promise<void>;
}

const NO_OP_LOCK: JobLock = { release: async () => {} };

/**
 * Take the named lock (migration 20261227000002). Returns null while another
 * holder has it. Fails open (logs, returns a no-op lock) on a DB error, so a
 * database issue never blocks the admin tools.
 */
export async function acquireJobLock(
  name: string,
  ttlSeconds: number = DEFAULT_JOB_LOCK_TTL_SECONDS
): Promise<JobLock | null> {
  const supabase = getSupabaseAdmin();
  try {
    const { data: token, error } = await supabase.rpc("try_acquire_job_lock", {
      p_name: name,
      p_ttl_seconds: ttlSeconds,
    });
    if (error) {
      logger.error("Job lock acquire failed", { name, error });
      return NO_OP_LOCK;
    }
    if (!token) return null;

    return {
      release: async () => {
        const { error: releaseError } = await supabase.rpc("release_job_lock", {
          p_name: name,
          p_token: token,
        });
        if (releaseError) logger.error("Job lock release failed", { name, error: releaseError });
      },
    };
  } catch (error) {
    logger.error("Unexpected job lock error", { name, error });
    return NO_OP_LOCK;
  }
}
