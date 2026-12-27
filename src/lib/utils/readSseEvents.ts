export type SseEvent = Record<string, unknown> & { type?: string };

/** Reads a `data: {json}` server-sent event stream, calling `onEvent` per event. */
export async function readSseEvents(
  response: Response,
  onEvent: (event: SseEvent) => void
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      let event: SseEvent;
      try {
        event = JSON.parse(line.slice(6)) as SseEvent;
      } catch {
        continue;
      }
      onEvent(event);
    }
  }
}
