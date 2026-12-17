/**
 * The bridge between an app's sandboxed frame and Karma's API.
 *
 * The frame holds no credential. It posts a request; the page checks it here
 * and makes the call with the app's short-lived token, never the user's
 * session, and only to the indexer. The server decides what the token may do
 * (the version's scopes, the community, the viewer's own permissions); these
 * checks keep the token from ever going anywhere else.
 */

export const BRIDGE_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type BridgeMethod = (typeof BRIDGE_METHODS)[number];

export const BRIDGE_LIMITS = {
  maxPathLength: 512,
  maxQueryKeys: 20,
  maxQueryValueLength: 2_000,
  maxBodyBytes: 1_000_000,
  maxInFlight: 16,
} as const;

export interface BridgeRequest {
  readonly id: number;
  readonly method: BridgeMethod;
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
  readonly body: unknown;
}

export interface BridgeResponse {
  readonly status: number;
  readonly body: unknown;
}

const PATH_PATTERN = /^\/v2\/[A-Za-z0-9\-._~%:@/]*$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBridgeMethod(value: unknown): value is BridgeMethod {
  return typeof value === "string" && (BRIDGE_METHODS as readonly string[]).includes(value);
}

/**
 * A path the app may call: under /v2/, no empty or dot segments (encoded or
 * not), no query or fragment, nothing that would leave the API's path.
 */
export function isSafeAppPath(path: string): boolean {
  if (path.length > BRIDGE_LIMITS.maxPathLength || !PATH_PATTERN.test(path)) return false;
  const segments = path.slice(1).split("/");
  return segments.every((segment, index) => {
    if (segment === "") return index === segments.length - 1 && index > 1;
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return false;
    }
    return decoded !== "." && decoded !== ".." && !/[/\\?#]/.test(decoded);
  });
}

function parseQuery(value: unknown): Record<string, string> | null {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) return null;
  const entries = Object.entries(value).filter(([, entry]) => entry !== undefined);
  if (entries.length > BRIDGE_LIMITS.maxQueryKeys) return null;
  const query: Record<string, string> = {};
  for (const [key, entry] of entries) {
    if (typeof entry !== "string" && typeof entry !== "number" && typeof entry !== "boolean") {
      return null;
    }
    const text = String(entry);
    if (key.length > 100 || text.length > BRIDGE_LIMITS.maxQueryValueLength) return null;
    query[key] = text;
  }
  return query;
}

/** The request an app posted, or null when anything about it is off. */
export function parseBridgeRequest(data: unknown): BridgeRequest | null {
  if (!isRecord(data) || data.type !== "karma:request") return null;
  const { id, method, path, query, body } = data;
  if (typeof id !== "number" || !Number.isSafeInteger(id)) return null;
  if (!isBridgeMethod(method) || typeof path !== "string" || !isSafeAppPath(path)) return null;
  const parsedQuery = parseQuery(query);
  if (!parsedQuery) return null;
  if ((method === "GET" || method === "DELETE") && body !== undefined) return null;
  return { id, method, path, query: parsedQuery, body };
}

/** The absolute URL for a request, or null if it would leave the indexer's API. */
export function resolveBridgeUrl(baseURL: string, request: BridgeRequest): URL | null {
  const base = new URL(baseURL);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${basePath}${request.path}`, base.origin);
  if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}/v2/`)) return null;
  for (const [key, value] of Object.entries(request.query)) url.searchParams.set(key, value);
  return url;
}

function errorResponse(status: number, message: string): BridgeResponse {
  return { status, body: { error: message } };
}

export interface PerformBridgeOptions {
  readonly baseURL: string;
  readonly token: string;
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
}

/** Makes the call with the app token; every failure becomes a response for the app. */
export async function performBridgeRequest(
  request: BridgeRequest,
  options: PerformBridgeOptions
): Promise<BridgeResponse> {
  const url = resolveBridgeUrl(options.baseURL, request);
  if (!url) return errorResponse(400, "This path is not available to apps");

  let body: string | undefined;
  if (request.body !== undefined) {
    try {
      body = JSON.stringify(request.body);
    } catch {
      return errorResponse(400, "The request body is not JSON");
    }
    if (new Blob([body]).size > BRIDGE_LIMITS.maxBodyBytes) {
      return errorResponse(413, "The request body is too large");
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${options.token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: options.signal,
    });
  } catch {
    return errorResponse(0, "Karma could not be reached");
  }

  const text = await response.text().catch(() => "");
  if (!text) return { status: response.status, body: null };
  try {
    return { status: response.status, body: JSON.parse(text) };
  } catch {
    return { status: response.status, body: { error: "The response was not JSON" } };
  }
}
