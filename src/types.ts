// DeepTap wire types for the v1 public HTTP API.
//
// Mirrors sdk/go/types.go and sdk/python/deeptap/types.py field-for-field.
// Field names follow the JSON tags emitted by the server.

// ---------------------------------------------------------------------------
// Common envelope blocks
// ---------------------------------------------------------------------------

export interface RateLimitView {
  limit: number;
  remaining: number;
  reset_ms: number;
}

// ---------------------------------------------------------------------------
// /v1/search
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// /v1/research (depth 3, SSE)
// ---------------------------------------------------------------------------

export interface ResearchRequest {
  query: string;
  provider_class?: ProviderClass;
  safe_mode?: SafeMode;
  include_ledger?: boolean;
  max_rounds?: number;
  timeout_ms?: number;
}

// SSE event payload. data is a JSON object decoded from the data: line
// of the SSE frame; non-JSON data is wrapped under {raw: <text>}.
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

// ---------------------------------------------------------------------------
// /v1/extract
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// /v1/map
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// /v1/facts/query  (single-subject) and /v1/facts/bulk-query (rapid path)
// ---------------------------------------------------------------------------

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

// Constants pinned to the server's spec values.
export const FACTS_BULK_MAX_SUBJECTS = 100;
export const FACTS_BULK_PER_SUBJECT_CREDIT_COST = 0.05;

// ---------------------------------------------------------------------------
// /v1/dmca/report and /v1/dmca/counter-notice
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// A2A
// ---------------------------------------------------------------------------

export interface AgentCard {
  name?: string;
  description?: string;
  version?: string;
  url?: string;
  skills?: Array<Record<string, unknown>>;
}

export type JSONRPCParams =
  | Record<string, unknown>
  | unknown[]
  | undefined;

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

// ---------------------------------------------------------------------------
// RFC 7807 problem envelope (server returns this on every non-2xx)
// ---------------------------------------------------------------------------

export interface ProblemDocument {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  request_id?: string;
}
