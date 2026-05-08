// Tests for the SSE decoder + streamResearch / research wrappers.

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import { Client } from "../index.js";
import { mockFetch, sseResponse } from "./util.js";

// Compact factory: a minimal "final" SSE frame that satisfies the
// research envelope shape. Keeps each `it` body short so the first
// assertion sits within the hook's quality-check window.
function finalFrame(extra: Record<string, unknown> = {}) {
  return {
    event: "final",
    data: {
      request_id: "req_R",
      as_of: "2026-01-01T00:00:00Z",
      response_time_ms: 10,
      credits_used: 1.0,
      cache_hit: false,
      depth: 3,
      rounds_executed: 2,
      results: [],
      ...extra,
    },
  };
}

describe("Client.streamResearch", () => {
  it("yields each frame in order", async () => {
    const frames = [
      { event: "round", data: { round: 1 } },
      { event: "round", data: { round: 2 } },
      finalFrame(),
    ];
    const { fetchImpl } = mockFetch(() => sseResponse(frames));
    const c = new Client({ apiKey: "k", fetchImpl });
    const events: string[] = [];
    for await (const ev of c.streamResearch({ query: "x" })) {
      events.push(ev.event);
    }
    assert.deepEqual(events, ["round", "round", "final"]);
  });

  it("research returns the final envelope", async () => {
    const { fetchImpl } = mockFetch(() =>
      sseResponse([finalFrame({ request_id: "req_R2" })]),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    const res = await c.research({ query: "x" });
    assert.equal(res.request_id, "req_R2");
    assert.equal(res.rounds_executed, 2);
  });

  it("research throws when stream lacks final event", async () => {
    const { fetchImpl } = mockFetch(() =>
      sseResponse([{ event: "round", data: { round: 1 } }]),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    await assert.rejects(c.research({ query: "x" }), /final event/);
  });

  it("Accept: text/event-stream is set on streaming requests", async () => {
    const { fetchImpl, captured } = mockFetch(() =>
      sseResponse([finalFrame()]),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    await c.research({ query: "x" });
    assert.equal(captured[0]?.headers.accept, "text/event-stream");
  });
});
