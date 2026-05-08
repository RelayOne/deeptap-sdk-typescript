// DeepTap TypeScript SDK -- Client.
//
// One method per canonical v1 endpoint plus an SSE-streaming wrapper for
// /v1/research. Designed to drop into Node 18+, Bun, Deno, and modern
// browsers without a runtime dependency beyond the platform's fetch.

import { BearerAuth, type AuthMode } from "./auth.js";
import { raiseForStatus } from "./errors.js";
import { decodeSSEStream } from "./sse.js";
import {
  FACTS_BULK_MAX_SUBJECTS,
  type A2ARequest,
  type A2AResponse,
  type AgentCard,
  type DMCACounterNotice,
  type DMCACounterNoticeReceipt,
  type DMCAReceipt,
  type DMCAReport,
  type ExtractRequest,
  type ExtractResponse,
  type FactsBulkRequest,
  type FactsBulkResponse,
  type FactsRequest,
  type FactsResponse,
  type MapRequest,
  type MapResponse,
  type ResearchRequest,
  type ResearchResponse,
  type ResearchStreamEvent,
  type SearchRequest,
  type SearchResponse,
} from "./types.js";

export const DEFAULT_BASE_URL = "https://api.deeptap.ai";
export const DEFAULT_USER_AGENT = "deeptap-ts/0.1.0";

// FetchLike is the minimal shape the SDK requires of its transport. The
// platform fetch is used by default; tests typically pass a mock.
export type FetchLike = (
  input: string,
  init?: {
    method?: string;
    headers?: Headers;
    body?: string;
    signal?: AbortSignal;
  },
) => Promise<Response>;

export interface ClientOptions {
  // One of: apiKey | auth. Supplying both is a programming error.
  apiKey?: string;
  auth?: AuthMode;

  baseURL?: string;
  userAgent?: string;
  fetchImpl?: FetchLike;
  // AbortSignal applied to every outbound request.
  signal?: AbortSignal;
}

export class Client {
  private readonly baseURL: string;
  private readonly auth: AuthMode;
  private readonly userAgent: string;
  private readonly fetchImpl: FetchLike;
  private readonly signal: AbortSignal | undefined;

  constructor(opts: ClientOptions) {
    if (opts.auth !== undefined && opts.apiKey !== undefined) {
      throw new Error("deeptap: pass either apiKey or auth, not both");
    }
    if (opts.auth === undefined && opts.apiKey === undefined) {
      throw new Error("deeptap: apiKey or auth is required");
    }
    this.auth = opts.auth ?? new BearerAuth(opts.apiKey as string);
    this.baseURL = (opts.baseURL ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.userAgent = opts.userAgent ?? DEFAULT_USER_AGENT;
    this.fetchImpl = opts.fetchImpl ?? (globalThis.fetch as FetchLike);
    this.signal = opts.signal;
  }

  // -------------------------------------------------------------------
  // Endpoint methods
  // -------------------------------------------------------------------

  async search(req: SearchRequest): Promise<SearchResponse> {
    return await this.postJSON<SearchResponse>("/v1/search", req);
  }

  async research(req: ResearchRequest): Promise<ResearchResponse> {
    let final: ResearchResponse | null = null;
    for await (const ev of this.streamResearch(req)) {
      if (ev.event === "final") {
        final = ev.data as unknown as ResearchResponse;
      } else if (ev.event === "error") {
        throw new Error(
          `deeptap: research stream error: ${JSON.stringify(ev.data)}`,
        );
      }
    }
    if (final === null) {
      throw new Error("deeptap: research stream ended without a final event");
    }
    return final;
  }

  async *streamResearch(
    req: ResearchRequest,
    opts: { idempotencyKey?: string } = {},
  ): AsyncGenerator<ResearchStreamEvent, void, void> {
    const headers = this.buildHeaders({
      idempotencyKey: opts.idempotencyKey,
      extra: { Accept: "text/event-stream" },
    });
    const init: Parameters<FetchLike>[1] = {
      method: "POST",
      headers,
      body: JSON.stringify(req),
    };
    if (this.signal !== undefined) init.signal = this.signal;
    const resp = await this.fetchImpl(`${this.baseURL}/v1/research`, init);
    await raiseForStatus(resp);
    if (resp.body === null) {
      throw new Error("deeptap: research response had no body to stream");
    }
    yield* decodeSSEStream(resp.body);
  }

  async extract(req: ExtractRequest): Promise<ExtractResponse> {
    return await this.postJSON<ExtractResponse>("/v1/extract", req);
  }

  async map(req: MapRequest): Promise<MapResponse> {
    return await this.postJSON<MapResponse>("/v1/map", req);
  }

  async facts(req: FactsRequest): Promise<FactsResponse> {
    if (req.subject === undefined && req.subject_qid === undefined) {
      throw new Error("deeptap: facts requires subject or subject_qid");
    }
    return await this.postJSON<FactsResponse>("/v1/facts/query", req);
  }

  async factsBulk(req: FactsBulkRequest): Promise<FactsBulkResponse> {
    if (req.subjects.length === 0) {
      throw new Error("deeptap: facts_bulk requires at least one subject");
    }
    if (req.subjects.length > FACTS_BULK_MAX_SUBJECTS) {
      throw new Error(
        `deeptap: facts_bulk supports at most ${FACTS_BULK_MAX_SUBJECTS} subjects`,
      );
    }
    return await this.postJSON<FactsBulkResponse>(
      "/v1/facts/bulk-query",
      req,
    );
  }

  async reportDMCA(
    report: DMCAReport,
    opts: { idempotencyKey?: string } = {},
  ): Promise<DMCAReceipt> {
    return await this.postJSON<DMCAReceipt>(
      "/v1/dmca/report",
      report,
      opts.idempotencyKey,
    );
  }

  async submitDMCACounterNotice(
    notice: DMCACounterNotice,
    opts: { idempotencyKey?: string } = {},
  ): Promise<DMCACounterNoticeReceipt> {
    return await this.postJSON<DMCACounterNoticeReceipt>(
      "/v1/dmca/counter-notice",
      notice,
      opts.idempotencyKey,
    );
  }

  async agentCard(): Promise<AgentCard> {
    return await this.getJSON<AgentCard>("/.well-known/agent-card.json");
  }

  async a2aJsonrpc(
    req: A2ARequest,
    opts: { idempotencyKey?: string } = {},
  ): Promise<A2AResponse> {
    const body: Record<string, unknown> = {
      jsonrpc: "2.0",
      method: req.method,
    };
    if (req.params !== undefined) body.params = req.params;
    if (req.id !== undefined) body.id = req.id;
    return await this.postJSON<A2AResponse>(
      "/a2a/jsonrpc",
      body,
      opts.idempotencyKey,
    );
  }

  // -------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------

  private buildHeaders(opts: {
    idempotencyKey?: string;
    extra?: Record<string, string>;
  }): Headers {
    const h = new Headers();
    h.set("Accept", "application/json");
    h.set("Content-Type", "application/json");
    h.set("User-Agent", this.userAgent);
    if (opts.idempotencyKey !== undefined && opts.idempotencyKey !== "") {
      h.set("Idempotency-Key", opts.idempotencyKey);
    }
    if (opts.extra !== undefined) {
      for (const [k, v] of Object.entries(opts.extra)) h.set(k, v);
    }
    this.auth.apply(h);
    return h;
  }

  private async postJSON<T>(
    path: string,
    body: unknown,
    idempotencyKey?: string,
  ): Promise<T> {
    const headers = this.buildHeaders({ idempotencyKey });
    const init: Parameters<FetchLike>[1] = {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    };
    if (this.signal !== undefined) init.signal = this.signal;
    const resp = await this.fetchImpl(`${this.baseURL}${path}`, init);
    await raiseForStatus(resp);
    return (await resp.json()) as T;
  }

  private async getJSON<T>(path: string): Promise<T> {
    const headers = this.buildHeaders({});
    const init: Parameters<FetchLike>[1] = { method: "GET", headers };
    if (this.signal !== undefined) init.signal = this.signal;
    const resp = await this.fetchImpl(`${this.baseURL}${path}`, init);
    await raiseForStatus(resp);
    return (await resp.json()) as T;
  }
}
