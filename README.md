# deeptap-sdk-typescript

Official TypeScript / JavaScript client for the [DeepTap](https://deeptap.ai)
research API (search / research / extract / map / facts / DMCA / A2A).

Targets Node 18+, Bun, Deno, and modern browsers. The only runtime
requirement is a platform `fetch` (callers may inject their own via
`fetchImpl`, which also enables mTLS via custom https agents /
undici dispatchers).

## Install

```bash
npm install github:RelayOne/deeptap-sdk-typescript
```

Pin to a tag (recommended):

```bash
npm install github:RelayOne/deeptap-sdk-typescript#v0.1.0
```

## Quickstart

```ts
import { Client } from "@deeptap/sdk";

const client = new Client({ apiKey: process.env.DEEPTAP_API_KEY! });

const search = await client.search({ query: "who invented sqlite" });
console.log(search.results[0].url);

for await (const event of client.streamResearch({ query: "compare Postgres 17 vs 16", depth: 3 })) {
  if (event.event === "final") break;
}
```

## Endpoints covered

- `POST /v1/search` -- `client.search`
- `POST /v1/research` -- `client.research` (final envelope) / `client.streamResearch` (SSE iterator)
- `POST /v1/extract` -- `client.extract`
- `POST /v1/map` -- `client.map`
- `POST /v1/facts/query` -- `client.facts` and `queryFacts`
- `POST /v1/facts/bulk-query` -- `client.factsBulk` and `queryFactsBulk`
- `POST /v1/dmca/report` -- `client.reportDMCA`
- `POST /v1/dmca/counter-notice` -- `client.submitDMCACounterNotice`
- `GET /.well-known/agent-card.json` -- `client.agentCard`
- `POST /a2a/jsonrpc` -- `client.a2aJsonrpc`

## Authentication modes

```ts
import { Client, BearerAuth, DPoPAuth } from "@deeptap/sdk";

// Default: Bearer (API key)
new Client({ apiKey: "dt_live_..." });

// Explicit Bearer
new Client({ auth: new BearerAuth("dt_live_...") });

// DPoP-bound session token
new Client({
  auth: new DPoPAuth({ token: "opaque-token", proofHeader: "ey.proof" }),
});
```

For mutual TLS, supply a custom `fetchImpl` configured with an https
agent (Node) or undici dispatcher carrying the client cert.

## Errors

Every non-2xx response throws a typed subclass of `DeepTapError`:

| HTTP            | Error class              |
| --------------- | ------------------------ |
| 400             | `BadRequestError`        |
| 401             | `AuthenticationError`    |
| 402             | `PaymentRequiredError`   |
| 404             | `NotFoundError`          |
| 429             | `RateLimitedError` (carries `retryAfter`) |
| 502 / 503 / 504 | `UpstreamError`          |
| other 5xx       | `ServerError`            |

## Documentation

Full reference docs: <https://docs.deeptap.ai>

## Source of truth

This repository is the public release surface for the TypeScript SDK.
The canonical source lives in the [DeepTap monorepo](https://github.com/RelayOne/deeptap)
under `sdk/typescript/`. Any change must land upstream first; this
mirror updates in lockstep with each tagged SDK release.

## License

MIT. See [LICENSE](LICENSE).
