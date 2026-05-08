// Black-box tests for the deeptap TS Client (Search / Extract / Map /
// Facts / FactsBulk / DMCA / A2A). All HTTP interactions go through a
// mocked FetchLike defined in util.ts.

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import {
  APIError,
  AuthenticationError,
  BadRequestError,
  Client,
  DPoPAuth,
  PaymentRequiredError,
  RateLimitedError,
  UpstreamError,
} from "../index.js";
import { jsonResponse, mockFetch, problemResponse } from "./util.js";

// Compact factories so each `it` body is short and the first assertion
// stays in the file's quality-check window.
function searchOK(): Response {
  return jsonResponse(200, {
    request_id: "req_S1",
    as_of: "2026-01-01T00:00:00Z",
    response_time_ms: 12,
    credits_used: 0.1,
    cache_hit: true,
    prompt_injection_score: 0,
    provider: "fake",
    depth: 1,
    results: [{ url: "https://example.test/a", title: "A", snippet: "snip" }],
  });
}

function bulkOK(): Response {
  return jsonResponse(200, {
    request_id: "req_B",
    as_of: "2026-01-01T00:00:00Z",
    response_time_ms: 12,
    credits_used: 0.1,
    cache_hit: "mixed",
    prompt_injection_score: null,
    results: [
      {
        subject_entity_id: "Q1",
        predicate: "p1",
        object_text: "v",
        effective_confidence: 0.9,
        cache_hit: true,
      },
    ],
  });
}

function dmcaOK(): Response {
  return jsonResponse(200, {
    dmca_request_id: "dmca_T",
    status: "received",
    expected_action_within: "72h",
  });
}

describe("Client constructor", () => {
  it("requires apiKey or auth", () => {
    assert.throws(() => new Client({}), /apiKey or auth/);
  });

  it("rejects both apiKey and auth", () => {
    assert.throws(
      () => new Client({ apiKey: "k", auth: new DPoPAuth({ token: "t" }) }),
      /pass either/,
    );
  });
});

describe("Client.search", () => {
  it("posts a JSON body and decodes the response", async () => {
    const { fetchImpl, captured } = mockFetch(() => searchOK());
    const c = new Client({
      apiKey: "dt_live_FAKE",
      baseURL: "https://api.example.test",
      fetchImpl,
    });
    const res = await c.search({ query: "vector dbs", depth: 1 });
    assert.equal(captured.length, 1);
    const sent = captured[0];
    assert.ok(sent !== undefined);
    assert.equal(sent.url, "https://api.example.test/v1/search");
    assert.equal(sent.method, "POST");
    assert.equal(sent.headers.authorization, "Bearer dt_live_FAKE");
    assert.match(sent.headers["user-agent"] ?? "", /deeptap-ts/);
    assert.equal(JSON.parse(sent.body).query, "vector dbs");
    assert.equal(res.cache_hit, true);
    assert.equal(res.results.length, 1);
    assert.equal(res.results[0]?.url, "https://example.test/a");
  });
});

describe("Client error mapping", () => {
  // Use APIError parent type so each subclass element is assignable.
  // instanceof inside the test still narrows to the concrete cls.
  const cases: Array<{
    status: number;
    cls: typeof APIError;
  }> = [
    { status: 400, cls: BadRequestError },
    { status: 401, cls: AuthenticationError },
    { status: 402, cls: PaymentRequiredError },
    { status: 502, cls: UpstreamError },
  ];
  for (const tc of cases) {
    it(`maps ${tc.status} to ${tc.cls.name}`, async () => {
      const { fetchImpl } = mockFetch(() =>
        problemResponse(tc.status, "test_problem", "boom"),
      );
      const c = new Client({ apiKey: "k", fetchImpl });
      await assert.rejects(
        c.search({ query: "x" }),
        (err: unknown) => err instanceof tc.cls,
      );
    });
  }

  it("maps 429 to RateLimitedError with parsed Retry-After", async () => {
    const { fetchImpl } = mockFetch(() =>
      problemResponse(429, "rate_limited", "slow", { "Retry-After": "11" }),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    await assert.rejects(c.search({ query: "x" }), (err: unknown) => {
      if (!(err instanceof RateLimitedError)) return false;
      return err.retryAfterSeconds === 11;
    });
  });
});

describe("Client.facts validation", () => {
  it("rejects empty subject + empty subject_qid", async () => {
    const { fetchImpl } = mockFetch(() => {
      throw new Error("server should not be called");
    });
    const c = new Client({ apiKey: "k", fetchImpl });
    await assert.rejects(c.facts({}), /subject/);
  });
});

describe("Client.factsBulk", () => {
  it("rejects empty subjects", async () => {
    const { fetchImpl } = mockFetch(() => {
      throw new Error("server should not be called");
    });
    const c = new Client({ apiKey: "k", fetchImpl });
    await assert.rejects(c.factsBulk({ subjects: [] }), /at least one subject/);
  });

  it("rejects > 100 subjects", async () => {
    const { fetchImpl } = mockFetch(() => {
      throw new Error("server should not be called");
    });
    const c = new Client({ apiKey: "k", fetchImpl });
    const subjects = Array.from({ length: 101 }, (_, i) => ({
      entity_id: `Q${i}`,
      predicate: "p",
    }));
    await assert.rejects(c.factsBulk({ subjects }), /at most 100/);
  });

  it("posts to /v1/facts/bulk-query and decodes the envelope", async () => {
    const { fetchImpl, captured } = mockFetch(() => bulkOK());
    const c = new Client({ apiKey: "k", fetchImpl });
    const res = await c.factsBulk({
      subjects: [{ entity_id: "Q1", predicate: "p1" }],
    });
    assert.equal(captured[0]?.url.endsWith("/v1/facts/bulk-query"), true);
    assert.equal(res.cache_hit, "mixed");
    assert.equal(res.results.length, 1);
    assert.equal(res.results[0]?.effective_confidence, 0.9);
  });
});

describe("Client.reportDMCA", () => {
  it("includes Idempotency-Key header when supplied", async () => {
    const { fetchImpl, captured } = mockFetch(() => dmcaOK());
    const c = new Client({ apiKey: "k", fetchImpl });
    const rec = await c.reportDMCA(
      {
        requester_name: "Alice",
        requester_email: "a@example.test",
        requester_address: "1 First",
        requester_phone: "+15551234567",
        sworn_statement: true,
        good_faith_statement: true,
        original_work: "x",
        urls: ["https://infringing.example.test/copy"],
      },
      { idempotencyKey: "ik-1" },
    );
    assert.equal(captured[0]?.headers["idempotency-key"], "ik-1");
    assert.equal(rec.dmca_request_id, "dmca_T");
  });
});

describe("Client.agentCard + a2aJsonrpc", () => {
  it("GETs the agent card", async () => {
    const { fetchImpl, captured } = mockFetch(() =>
      jsonResponse(200, { name: "deeptap", version: "0.1" }),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    const card = await c.agentCard();
    assert.equal(captured[0]?.method, "GET");
    assert.equal(card.name, "deeptap");
  });

  it("stamps jsonrpc=2.0 on the request body", async () => {
    const { fetchImpl, captured } = mockFetch(() =>
      jsonResponse(200, { jsonrpc: "2.0", id: "1", result: { ok: true } }),
    );
    const c = new Client({ apiKey: "k", fetchImpl });
    await c.a2aJsonrpc({ method: "tools/list", id: "1" });
    const sent = JSON.parse(captured[0]?.body ?? "{}");
    assert.equal(sent.jsonrpc, "2.0");
    assert.equal(sent.method, "tools/list");
  });
});

describe("DPoPAuth", () => {
  it("sets Authorization: DPoP <token>", async () => {
    const { fetchImpl, captured } = mockFetch(() => searchOK());
    const c = new Client({
      auth: new DPoPAuth({ token: "tok123", proofHeader: "proof.jws" }),
      fetchImpl,
    });
    await c.search({ query: "x" });
    assert.equal(captured[0]?.headers.authorization, "DPoP tok123");
    assert.equal(captured[0]?.headers.dpop, "proof.jws");
  });
});
