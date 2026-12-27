import "server-only";
import { conflict } from "@/lib/api/route";
import { acquireJobLock, type JobLock } from "@/lib/services/jobLockService";

/** Keeps the lock until the stream ends, errors or the client disconnects. */
function releaseWhenDrained(body: ReadableStream<Uint8Array>, lock: JobLock) {
  const reader = body.getReader();
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    void lock.release();
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          release();
          controller.close();
          return;
        }
        controller.enqueue(value);
      } catch (error) {
        release();
        controller.error(error);
      }
    },
    async cancel(reason) {
      release();
      await reader.cancel(reason);
    },
  });
}

/**
 * Run an admin batch handler under the named job lock: a second runner gets
 * 409 `conflict` instead of processing the same rows. A streamed response
 * keeps the lock until its body is drained.
 */
export async function withJobLock(name: string, run: () => Promise<Response>): Promise<Response> {
  const lock = await acquireJobLock(name);
  if (!lock) throw conflict("A sync job is already running", { lock: name });

  let response: Response;
  try {
    response = await run();
  } catch (error) {
    await lock.release();
    throw error;
  }

  const streamed = response.headers.get("content-type")?.startsWith("text/event-stream");
  if (!streamed || !response.body) {
    await lock.release();
    return response;
  }
  return new Response(releaseWhenDrained(response.body, lock), {
    status: response.status,
    headers: response.headers,
  });
}
