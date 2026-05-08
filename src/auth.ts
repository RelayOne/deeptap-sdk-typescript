// Auth strategies accepted by the DeepTap API.
//
// The server's middleware (internal/middleware/payment_dispatch.go)
// inspects the Authorization header scheme to route requests:
//
//   * Bearer <api-key>   API-key path (dt_live_*)
//   * DPoP <token>       DPoP-bound session token
//   * mTLS               TLS client cert (browser/runtime-specific;
//                        callers wire it via a custom fetch impl)

export interface AuthMode {
  // apply mutates the outbound Headers, typically by setting the
  // Authorization header. mTLS implementations leave the headers
  // untouched and configure their identity at the fetch / agent layer.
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

// DPoPAuth implements Authorization: DPoP <token> plus optional DPoP
// proof header. The SDK does NOT mint the proof JWT; callers compute
// it out-of-band (typically with a key-bound JWS library) and supply
// the resulting strings via this constructor.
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
