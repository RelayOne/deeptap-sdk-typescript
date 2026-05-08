// DeepTap TypeScript SDK
//
// Single-file SDK covering the v1 public HTTP API. Targets Node 18+,
// Bun, Deno, and modern browsers; the only runtime requirement is the
// platform's fetch (callers may inject their own via fetchImpl, which
// also opens the door to mTLS via custom https agents / undici
// dispatchers).
//
// Endpoints (10): search, research (returning the final SSE envelope),
// streamResearch (yielding each frame), extract, map, facts, factsBulk,
// reportDMCA, submitDMCACounterNotice, agentCard, a2aJsonrpc.
//
// Auth modes: BearerAuth (default), DPoPAuth (caller mints proof JWT),
// mTLS via caller-supplied fetchImpl. Errors surface as typed APIError
// subclasses (BadRequestError, AuthenticationError, PaymentRequiredError,
// NotFoundError, RateLimitedError, UpstreamError, ServerError) all
// rooted at DeepTapError.
//
// Wire shapes mirror sdk/go/types.go and sdk/python/deeptap/types.py
// field-for-field; field names follow the JSON tags emitted by the
// server.

// ===========================================================================
// Wire types
// ===========================================================================

export interface RateLimitView {
  limit: number;
  remaining: number;
  reset_ms: number;
}

// /v1/search ---------------------------------------------------------------

export type ProviderClass = "safe" | "fast";
export type SafeMode = "off" | "moderate" | "strict" | "agent";
export type SearchDepth = 1 | 2;

export interface SearchRequest {
  query: string;
  depth?: SearchDepth;
  provider_class?: ProviderClass;
  count?: number;
  country?: string;
  language?: string;
  safe_mode?: SafeMode;
  sub_queries?: string[];
  include_ledger?: boolean;
  source_suggest?: boolean;
}

export interface SearchResult {
  url: string;
  normalized_url?: string;
  title: string;
  snippet: string;
  domain?: string;
  score?: number;
  published_at?: string;
  rerank_score?: number;
}

export interface DecompositionView {
  model?: string;
  provider?: string;
  generation_id?: string;
  sub_queries?: string[];
  tokens_prompt?: number;
  tokens_completion?: number;
  cost_usd?: number;
  latency_ms?: number;
}

export interface RerankerView {
  model?: string;
  implementation?: string;
  latency_ms?: number;
  docs_scored?: number;
  error?: string;
}

export interface SearchResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  credits_used: number;
  cache_hit: boolean;
  cache_hit_type?: string;
  cache_keys_hit?: string[];
  prompt_injection_score: number;
  provider: string;
  depth: number;
  rounds_executed?: number;
  stop_reason?: string;
  results: SearchResult[];
  warnings?: string[];
  unsafe_reasons?: string[];
  freshness_class?: string;
  freshness_reason?: string;
  decomposition?: DecompositionView;
  reranker?: RerankerView;
  rate_limit?: RateLimitView;
}

// /v1/research (depth 3, SSE) ----------------------------------------------

export interface ResearchRequest {
  query: string;
  provider_class?: ProviderClass;
  safe_mode?: SafeMode;
  include_ledger?: boolean;
  max_rounds?: number;
  timeout_ms?: number;
}

export interface ResearchStreamEvent {
  event: string;
  data: Record<string, unknown>;
}

export interface ResearchResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  credits_used: number;
  cache_hit: boolean;
  cache_hit_type?: string;
  cache_keys_hit?: string[];
  depth: number;
  rounds_executed: number;
  stop_reason?: string;
  provider?: string;
  results: SearchResult[];
  warnings?: string[];
  unsafe_reasons?: string[];
  decomposition?: DecompositionView;
  rate_limit?: RateLimitView;
}

// /v1/extract --------------------------------------------------------------

export type ExtractMode = "excerpt" | "full";

export interface ExtractRequest {
  urls: string[];
  query?: string;
  mode?: ExtractMode;
  safe_mode?: "off" | "agent";
  timeout_ms?: number;
}

export interface ExtractResult {
  url: string;
  normalized_url?: string;
  title?: string;
  domain?: string;
  excerpt?: string;
  text?: string;
  content_length?: number;
  extracted_at?: string;
  warnings?: string[];
  sanitized_content?: string;
  untrusted_content?: string;
  trusted_snippet?: string;
  prompt_injection_score?: number;
  unsafe_reasons?: string[];
}

export interface FirewallView {
  layer1_stripped_bytes: number;
  layer1_patterns_matched?: string[];
  layer2_model?: string;
  layer2_implementation: string;
  layer2_latency_ms?: number;
  layer2_docs_scored?: number;
}

export interface ExtractResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  credits_used: number;
  cache_hit: boolean;
  cache_hit_type?: string;
  cache_keys_hit?: string[];
  prompt_injection_score: number;
  unsafe_reasons?: string[];
  sanitized_content_bytes?: number;
  untrusted_content_bytes?: number;
  firewall?: FirewallView;
  safe_mode_applied?: string;
  results: ExtractResult[];
  rate_limit?: RateLimitView;
}

// /v1/map ------------------------------------------------------------------

export interface MapRequest {
  url: string;
  max_depth?: number;
  max_breadth?: number;
  limit?: number;
  allow_external?: boolean;
  include_subdomains?: boolean;
  exclude?: string[];
  provider_class?: ProviderClass;
}

export interface MapSources {
  robots_sitemap_urls: number;
  sitemap_urls: number;
  html_crawl_urls: number;
  pages_fetched: number;
}

export interface MapResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  url: string;
  credits_used: number;
  results: string[];
  sources: MapSources;
  dropped: number;
  truncated: boolean;
  prompt_injection_score: number;
}

// /v1/facts/query and /v1/facts/bulk-query --------------------------------

export type FactType =
  | "permanent"
  | "slow_decay"
  | "moderate_decay"
  | "fast_decay"
  | "volatile";

export type Stance = "supports" | "contradicts" | "neutral";

export type DomainTrustTier =
  | "authoritative"
  | "reliable"
  | "mixed"
  | "unreliable"
  | "adversarial"
  | "unknown";

export interface Evidence {
  source_url?: string;
  domain?: string;
  stance?: Stance;
  nli_score?: number;
  discovered_at?: string;
}

export interface Fact {
  id: string;
  subject_qid?: string;
  subject_text: string;
  predicate: string;
  object_text: string;
  object_type?: string;
  fact_type?: FactType;
  confidence_base: number;
  effective_confidence: number;
  last_confirmed_at: string;
  evidence_count: number;
  conflict_flag: boolean;
  evidence?: Evidence[];
}

export interface FactsRequest {
  subject?: string;
  subject_qid?: string;
  predicate?: string;
  min_confidence?: number;
  include_evidence?: boolean;
  max_results?: number;
}

export interface FactsResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  credits_used: number;
  cache_hit: boolean;
  prompt_injection_score: number | null;
  facts: Fact[];
  rate_limit?: RateLimitView;
}

export interface FactsBulkSubject {
  entity_id: string;
  predicate: string;
}

export interface FactsBulkRequest {
  subjects: FactsBulkSubject[];
  min_confidence?: number;
  include_provenance?: boolean;
  include_explanation?: boolean;
  max_evidence?: number;
}

export interface FactsBulkProvenance {
  source_url?: string;
  domain?: string;
  domain_trust_tier?: DomainTrustTier;
  stance?: Stance;
  nli_score?: number;
  discovered_at?: string;
}

export interface FactsBulkExplanation {
  base_confidence: number;
  decay_factor: number;
  evidence_count: number;
  evidence_count_factor: number;
  evidence_diversity: number;
  evidence_diversity_factor: number;
  effective_confidence: number;
  effective_confidence_formula: string;
}

export interface FactsBulkResult {
  subject_entity_id: string;
  predicate: string;
  object_text?: string;
  effective_confidence: number | null;
  fact_type?: FactType;
  last_confirmed_at?: string;
  provenance?: FactsBulkProvenance[];
  explanation?: FactsBulkExplanation;
  cache_hit: boolean;
}

export interface FactsBulkStats {
  cache_lookup_ms: number;
  db_lookup_ms: number;
  provenance_ms: number;
  total_ms: number;
}

export type FactsBulkCacheStatus = "hit" | "miss" | "mixed";

export interface FactsBulkResponse {
  request_id: string;
  as_of: string;
  response_time_ms: number;
  credits_used: number;
  cache_hit: FactsBulkCacheStatus;
  prompt_injection_score: number | null;
  results: FactsBulkResult[];
  stats?: FactsBulkStats;
  rate_limit?: RateLimitView;
}

export const FACTS_BULK_MAX_SUBJECTS = 100;
export const FACTS_BULK_PER_SUBJECT_CREDIT_COST = 0.05;

// /v1/dmca/report and /v1/dmca/counter-notice ------------------------------

export interface DMCAReport {
  requester_name: string;
  requester_email: string;
  requester_address: string;
  requester_phone: string;
  agent_of?: string;
  sworn_statement: boolean;
  good_faith_statement: boolean;
  original_work: string;
  urls: string[];
  evidence_url?: string;
}

export interface DMCAReceipt {
  dmca_request_id: string;
  status: string;
  expected_action_within: string;
}

export interface DMCACounterNotice {
  dmca_request_id: string;
  token: string;
  submitter_name: string;
  submitter_email: string;
  submitter_address: string;
  consent_to_jurisdiction: boolean;
  sworn_statement: boolean;
  original_url_set: string[];
}

export interface DMCACounterNoticeReceipt {
  counter_notice_id: string;
  reinstate_at: string;
}

// A2A ----------------------------------------------------------------------

export interface AgentCard {
  name?: string;
  description?: string;
  version?: string;
  url?: string;
  skills?: Array<Record<string, unknown>>;
}

export type JSONRPCParams = Record<string, unknown> | unknown[] | undefined;

export interface A2ARequest {
  method: string;
  params?: JSONRPCParams;
  id?: string | number;
}

export interface A2AResponse {
  jsonrpc: string;
  id?: string | number;
  result?: Record<string, unknown>;
  error?: Record<string, unknown>;
}

export interface ProblemDocument {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  request_id?: string;
}

// ===========================================================================
// Errors
// ===========================================================================

export class DeepTapError extends Error {
  override readonly name: string = "DeepTapError";
  constructor(message: string) {
    super(message);
  }
}

export class APIError extends DeepTapError {
  override readonly name: string = "APIError";
  readonly status: number;
  readonly problemType: string;
  readonly detail: string;
  readonly requestId: string | undefined;
  readonly body: string;

  constructor(args: {
    status: number;
    problemType: string;
    detail: string;
    requestId: string | undefined;
    body: string;
  }) {
    super(`deeptap: api ${args.status} ${args.problemType}: ${args.detail}`);
    this.status = args.status;
    this.problemType = args.problemType;
    this.detail = args.detail;
    this.requestId = args.requestId;
    this.body = args.body;
  }
}

export class BadRequestError extends APIError {
  override readonly name = "BadRequestError";
}
export class AuthenticationError extends APIError {
  override readonly name = "AuthenticationError";
}
export class PaymentRequiredError extends APIError {
  override readonly name = "PaymentRequiredError";
}
export class NotFoundError extends APIError {
  override readonly name = "NotFoundError";
}
export class RateLimitedError extends APIError {
  override readonly name = "RateLimitedError";
  readonly retryAfterSeconds: number | undefined;
  constructor(args: ConstructorParameters<typeof APIError>[0] & {
    retryAfterSeconds: number | undefined;
  }) {
    super(args);
    this.retryAfterSeconds = args.retryAfterSeconds;
  }
}
export class ServerError extends APIError {
  override readonly name = "ServerError";
}
export class UpstreamError extends APIError {
  override readonly name = "UpstreamError";
}

// raiseForStatus translates a Response into a typed DeepTapError, or
// resolves (no-op) for 2xx status codes.
export async function raiseForStatus(resp: Response): Promise<void> {
  if (resp.ok) return;

  let bodyText = "";
  try {
    bodyText = await resp.text();
  } catch {
    bodyText = "<binary>";
  }
  bodyText = bodyText.slice(0, 4096);

  let problem: ProblemDocument = {};
  try {
    problem = JSON.parse(bodyText) as ProblemDocument;
  } catch {
    problem = {};
  }
  const problemType = problem.type ?? "unknown";
  const detail = problem.detail ?? bodyText.slice(0, 200);
  const requestId =
    problem.request_id ??
    resp.headers.get("x-request-id") ??
    resp.headers.get("X-Request-Id") ??
    undefined;

  const args = {
    status: resp.status,
    problemType,
    detail,
    requestId: requestId ?? undefined,
    body: bodyText,
  };

  switch (resp.status) {
    case 400:
      throw new BadRequestError(args);
    case 401:
      throw new AuthenticationError(args);
    case 402:
      throw new PaymentRequiredError(args);
    case 404:
      throw new NotFoundError(args);
    case 429: {
      const raw =
        resp.headers.get("retry-after") ?? resp.headers.get("Retry-After");
      let retryAfterSeconds: number | undefined;
      if (raw !== null && raw !== "") {
        const n = Number(raw);
        retryAfterSeconds = Number.isFinite(n) && n >= 0 ? n : undefined;
      }
      throw new RateLimitedError({ ...args, retryAfterSeconds });
    }
    case 502:
    case 503:
    case 504:
      throw new UpstreamError(args);
    default:
      if (resp.status >= 500) throw new ServerError(args);
      throw new APIError(args);
  }
}

// ===========================================================================
// Auth
// ===========================================================================

export interface AuthMode {
  apply(headers: Headers): void;
}

export class BearerAuth implements AuthMode {
  readonly apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) {
      throw new Error("deeptap: BearerAuth requires apiKey");
    }
    this.apiKey = apiKey;
  }

  apply(headers: Headers): void {
    headers.set("Authorization", `Bearer ${this.apiKey}`);
  }
}

// DPoPAuth: Authorization: DPoP <token> plus optional DPoP proof header.
// The SDK does NOT mint the proof JWT; callers compute it out-of-band
// (typically with a key-bound JWS library) and supply the strings.
export class DPoPAuth implements AuthMode {
  readonly token: string;
  readonly proofHeader: string | undefined;

  constructor(args: { token: string; proofHeader?: string }) {
    if (!args.token) {
      throw new Error("deeptap: DPoPAuth requires token");
    }
    this.token = args.token;
    this.proofHeader = args.proofHeader;
  }

  apply(headers: Headers): void {
    headers.set("Authorization", `DPoP ${this.token}`);
    if (this.proofHeader !== undefined && this.proofHeader !== "") {
      headers.set("DPoP", this.proofHeader);
    }
  }
}

// ===========================================================================
// SSE decoder
// ===========================================================================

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
      let blankIdx = buffer.indexOf("\n\n");
      while (blankIdx !== -1) {
        const frame = buffer.slice(0, blankIdx);
        buffer = buffer.slice(blankIdx + 2);
        const ev = parseSSEFrame(frame);
        if (ev !== null) yield ev;
        blankIdx = buffer.indexOf("\n\n");
      }
    }
    buffer += decoder.decode();
    if (buffer.trim() !== "") {
      const ev = parseSSEFrame(buffer);
      if (ev !== null) yield ev;
    }
  } finally {
    reader.releaseLock();
  }
}

function parseSSEFrame(frame: string): ResearchStreamEvent | null {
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
      const payload = line.slice("data:".length).replace(/^ /, "");
      dataLines.push(payload);
      continue;
    }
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

// ===========================================================================
// Client
// ===========================================================================

export const DEFAULT_BASE_URL = "https://api.deeptap.ai";
export const DEFAULT_USER_AGENT = "deeptap-ts/0.1.0";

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
  apiKey?: string;
  auth?: AuthMode;
  baseURL?: string;
  userAgent?: string;
  fetchImpl?: FetchLike;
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

// ===========================================================================
// Backwards-compat thin facts/query helpers (S25 release surface).
// New code should use the Client class above.
// ===========================================================================

export interface FactsClientOptions {
  baseURL: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
}

export async function queryFactsBulk(
  opts: FactsClientOptions,
  request: FactsBulkRequest,
): Promise<FactsBulkResponse> {
  if (!request.subjects || request.subjects.length === 0) {
    throw new Error("deeptap: facts_bulk requires at least one subject");
  }
  if (request.subjects.length > FACTS_BULK_MAX_SUBJECTS) {
    throw new Error(
      `deeptap: facts_bulk supports at most ${FACTS_BULK_MAX_SUBJECTS} subjects`,
    );
  }
  const fetchFn = opts.fetchImpl ?? globalThis.fetch;
  const res = await fetchFn(`${opts.baseURL}/v1/facts/bulk-query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });
  if (!res.ok) {
    let problem: unknown = null;
    try {
      problem = await res.json();
    } catch {
      // body wasn't JSON; the caller still sees the HTTP code below
    }
    const err = new Error(
      `deeptap: /v1/facts/bulk-query failed with HTTP ${res.status}`,
    );
    (err as Error & { problem?: unknown; status?: number }).problem = problem;
    (err as Error & { problem?: unknown; status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as FactsBulkResponse;
}

export async function queryFacts(
  opts: FactsClientOptions,
  request: FactsRequest,
): Promise<FactsResponse> {
  if (request.subject === undefined && request.subject_qid === undefined) {
    throw new Error("deeptap: facts requires subject or subject_qid");
  }
  const fetchFn = opts.fetchImpl ?? globalThis.fetch;
  const res = await fetchFn(`${opts.baseURL}/v1/facts/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });
  if (!res.ok) {
    let problem: unknown = null;
    try {
      problem = await res.json();
    } catch {
      // body wasn't JSON; surface HTTP code only
    }
    const err = new Error(
      `deeptap: /v1/facts/query failed with HTTP ${res.status}`,
    );
    (err as Error & { problem?: unknown; status?: number }).problem = problem;
    (err as Error & { problem?: unknown; status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as FactsResponse;
}
