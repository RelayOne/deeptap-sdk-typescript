// Public API barrel for @deeptap/sdk.
//
// All wire types live in ./types; the runtime Client lives in ./client;
// errors and auth modes have their own modules. Consumers can import
// the Client + the types they need from the package root and never
// reach into a sub-path.

export * from "./types.js";
export * from "./errors.js";
export {
  type AuthMode,
  BearerAuth,
  DPoPAuth,
} from "./auth.js";
export {
  Client,
  DEFAULT_BASE_URL,
  DEFAULT_USER_AGENT,
  type ClientOptions,
  type FetchLike,
} from "./client.js";

// Convenience helpers retained for backward compatibility with the
// pre-Client surface (S25 facts/bulk-query thin wrappers). New code
// should use the Client class directly.
export { queryFacts, queryFactsBulk, type FactsClientOptions } from "./facts.js";
