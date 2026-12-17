import { describe, expect, it, vi } from "vitest";
import {
  type BridgeRequest,
  isSafeAppPath,
  parseBridgeRequest,
  performBridgeRequest,
  resolveBridgeUrl,
} from "@/src/features/karma-apps/lib/app-bridge";

const BASE = "https://indexer.test";

function request(overrides: Partial<BridgeRequest> = {}): BridgeRequest {
  return {
    id: 1,
    method: "GET",
    path: "/v2/communities/c/apps",
    query: {},
    body: undefined,
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("isSafeAppPath", () => {
  it.each([
    "/v2/communities/my-dao/collections/notes/records",
    "/v2/applications/APP-ABCD1234-EFGH56",
    "/v2/communities/my%20dao/apps",
  ])("allows %s", (path) => {
    expect(isSafeAppPath(path)).toBe(true);
  });

  it.each([
    ["a path outside /v2", "/v1/projects"],
    ["a relative path", "v2/projects"],
    ["a parent segment", "/v2/../user/api-keys"],
    ["an encoded parent segment", "/v2/%2e%2e/user/api-keys"],
    ["a mixed-case encoded parent segment", "/v2/%2E%2e/user"],
    ["a dot segment", "/v2/./projects"],
    ["an encoded slash", "/v2/communities%2F..%2Fuser"],
    ["an encoded backslash", "/v2/communities%5Cuser"],
    ["an empty segment", "/v2//user"],
    ["a protocol-relative path", "//evil.test/v2/x"],
    ["an absolute URL", "https://evil.test/v2/x"],
    ["a query string", "/v2/projects?admin=1"],
    ["a fragment", "/v2/projects#x"],
    ["a backslash", "/v2\\projects"],
    ["malformed encoding", "/v2/%E0%A4%A"],
    ["an overlong path", `/v2/${"a".repeat(600)}`],
  ])("refuses %s", (_label, path) => {
    expect(isSafeAppPath(path)).toBe(false);
  });
});

describe("parseBridgeRequest", () => {
  const valid = { type: "karma:request", id: 7, method: "POST", path: "/v2/x", body: { a: 1 } };

  it("reads a well-formed request", () => {
    expect(parseBridgeRequest({ ...valid, query: { limit: 10, flag: true } })).toEqual({
      id: 7,
      method: "POST",
      path: "/v2/x",
      query: { limit: "10", flag: "true" },
      body: { a: 1 },
    });
  });

  it.each([
    ["another message type", { ...valid, type: "karma:resize" }],
    ["a non-integer id", { ...valid, id: 1.5 }],
    ["an unknown method", { ...valid, method: "TRACE" }],
    ["an unsafe path", { ...valid, path: "/v2/../x" }],
    ["a nested query value", { ...valid, query: { a: { b: 1 } } }],
    [
      "too many query keys",
      { ...valid, query: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`k${i}`, "v"])) },
    ],
    ["a body on a GET", { ...valid, method: "GET" }],
    ["a body on a DELETE", { ...valid, method: "DELETE" }],
  ])("refuses %s", (_label, data) => {
    expect(parseBridgeRequest(data)).toBeNull();
  });
});

describe("resolveBridgeUrl", () => {
  it("keeps the indexer's own base path", () => {
    const url = resolveBridgeUrl(`${BASE}/api/`, request({ query: { limit: "5" } }));

    expect(url?.toString()).toBe(`${BASE}/api/v2/communities/c/apps?limit=5`);
  });

  it("encodes query values instead of splicing them into the URL", () => {
    const url = resolveBridgeUrl(BASE, request({ query: { after: "x&admin=1" } }));

    expect(url?.searchParams.get("after")).toBe("x&admin=1");
    expect(url?.searchParams.get("admin")).toBeNull();
  });
});

describe("performBridgeRequest", () => {
  it("sends only the app token, never cookies, and refuses redirects", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));

    const response = await performBridgeRequest(request(), {
      baseURL: BASE,
      token: "kapp_t",
      fetchImpl,
    });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe(`${BASE}/v2/communities/c/apps`);
    expect(init).toMatchObject({
      method: "GET",
      headers: { Authorization: "Bearer kapp_t" },
      credentials: "omit",
      redirect: "error",
    });
    expect(response).toEqual({ status: 200, body: { ok: true } });
  });

  it("sends a JSON body with its content type", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(201, {}));

    await performBridgeRequest(request({ method: "POST", body: { note: "hi" } }), {
      baseURL: BASE,
      token: "kapp_t",
      fetchImpl,
    });

    expect(fetchImpl.mock.calls[0][1]).toMatchObject({
      body: '{"note":"hi"}',
      headers: { "Content-Type": "application/json" },
    });
  });

  it("passes error statuses and bodies through to the app", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(403, { error: "Forbidden" }));

    const response = await performBridgeRequest(request(), {
      baseURL: BASE,
      token: "kapp_t",
      fetchImpl,
    });

    expect(response).toEqual({ status: 403, body: { error: "Forbidden" } });
  });

  it("answers 413 without calling the API when the body is too large", async () => {
    const fetchImpl = vi.fn();

    const response = await performBridgeRequest(
      request({ method: "POST", body: { blob: "x".repeat(1_000_001) } }),
      { baseURL: BASE, token: "kapp_t", fetchImpl }
    );

    expect(response.status).toBe(413);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("answers status 0 when the network fails", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const response = await performBridgeRequest(request(), {
      baseURL: BASE,
      token: "kapp_t",
      fetchImpl,
    });

    expect(response.status).toBe(0);
  });

  it("answers an empty body as null", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    const response = await performBridgeRequest(request({ method: "DELETE" }), {
      baseURL: BASE,
      token: "kapp_t",
      fetchImpl,
    });

    expect(response).toEqual({ status: 204, body: null });
  });
});
