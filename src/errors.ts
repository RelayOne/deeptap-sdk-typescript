// Typed exception hierarchy for the DeepTap SDK.
//
// Every HTTP failure raised by Client is a subclass of DeepTapError, so a
// caller that does not need granularity can `catch (e) { if (e instanceof
// DeepTapError) ... }` once and call it done.

import type { ProblemDocument } from "./types.js";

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
    // body wasn't JSON; fall back to text-only fields below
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
