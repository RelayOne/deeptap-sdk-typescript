// Test helpers shared by the deeptap TS SDK test suite.

import type { FetchLike } from "../index.js";

export interface CapturedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}

// mockFetch returns a FetchLike that records every call and replies
// with the handler's Response. The captured array is mutable so tests
// can inspect requests inline.
export function mockFetch(
  handler: (req: CapturedRequest) => Response | Promise<Response>,
): { fetchImpl: FetchLike; captured: CapturedRequest[] } {
  const captured: CapturedRequest[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const headers: Record<string, string> = {};
    if (init?.headers !== undefined) {
      init.headers.forEach((v, k) => {
        headers[k] = v;
      });
    }
    const cap: CapturedRequest = {
      url: input,
      method: init?.method ?? "GET",
      headers,
      body: init?.body ?? "",
    };
    captured.push(cap);
    return await handler(cap);
  };
  return { fetchImpl, captured };
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function problemResponse(
  status: number,
  type: string,
  detail: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(
    JSON.stringify({
      type,
      title: "Error",
      status,
      detail,
      request_id: "req_TESTREQID",
    }),
    {
      status,
      headers: {
        "Content-Type": "application/problem+json",
        ...extraHeaders,
      },
    },
  );
}

// sseResponse builds a text/event-stream Response from a list of
// (event, dataObject) tuples. Each frame is terminated by a blank line.
export function sseResponse(
  frames: Array<{ event: string; data: unknown }>,
): Response {
  const body = frames
    .map((f) => `event: ${f.event}\ndata: ${JSON.stringify(f.data)}\n\n`)
    .join("");
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}
