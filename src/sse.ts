// Server-Sent Events decoder used by Client.streamResearch.
//
// The DeepTap research endpoint always JSON-encodes its data payloads,
// so this decoder only handles the JSON case explicitly -- a non-JSON
// data line is wrapped under {raw: <text>} for caller diagnostics.

import type { ResearchStreamEvent } from "./types.js";

// decodeSSEStream consumes a ReadableStream<Uint8Array> (the body of a
// fetch Response) and yields one ResearchStreamEvent per SSE dispatch.
// The generator returns when the stream closes.
export async function* decodeSSEStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ResearchStreamEvent, void, void> {
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      // Flush every complete event (terminated by a blank line).
      let blankIdx = buffer.indexOf("\n\n");
      while (blankIdx !== -1) {
        const frame = buffer.slice(0, blankIdx);
        buffer = buffer.slice(blankIdx + 2);
        const ev = parseFrame(frame);
        if (ev !== null) yield ev;
        blankIdx = buffer.indexOf("\n\n");
      }
    }
    // Flush trailing data without a terminating blank line.
    buffer += decoder.decode();
    if (buffer.trim() !== "") {
      const ev = parseFrame(buffer);
      if (ev !== null) yield ev;
    }
  } finally {
    reader.releaseLock();
  }
}

function parseFrame(frame: string): ResearchStreamEvent | null {
  let eventName = "message";
  const dataLines: string[] = [];
  for (const rawLine of frame.split("\n")) {
    const line = rawLine.replace(/\r$/, "");
    if (line === "" || line.startsWith(":")) continue;
    if (line.startsWith("event:")) {
      const name = line.slice("event:".length).trim();
      if (name !== "") eventName = name;
      continue;
    }
    if (line.startsWith("data:")) {
      // SSE spec says trim a single leading space.
      const payload = line.slice("data:".length).replace(/^ /, "");
      dataLines.push(payload);
      continue;
    }
    // id:, retry:, and unknown SSE fields ignored.
  }
  if (dataLines.length === 0) return null;
  const raw = dataLines.join("\n");
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      data = parsed as Record<string, unknown>;
    } else {
      data = { raw: parsed };
    }
  } catch {
    data = { raw };
  }
  return { event: eventName, data };
}
