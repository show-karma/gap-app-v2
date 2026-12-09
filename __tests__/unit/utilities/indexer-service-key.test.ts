/**
 * @vitest-environment node
 */
import axios, { type InternalAxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INDEXER_SERVICE_KEY_HEADER,
  installIndexerServiceKey,
  shouldSendServiceKey,
  withServiceKey,
} from "@/utilities/indexer-service-key";

const INDEXER = "https://gapapi.karmahq.xyz";
const KEY = "k".repeat(48);

function sentHeaders(fetchMock: ReturnType<typeof vi.fn>): Headers {
  const init = fetchMock.mock.calls[0][1] as RequestInit | undefined;
  return new Headers(init?.headers);
}

describe("indexer service key", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_GAP_INDEXER_URL", INDEXER);
    vi.stubEnv("INDEXER_SERVICE_KEY", KEY);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("shouldSendServiceKey", () => {
    it("is true for the indexer origin", () => {
      expect(shouldSendServiceKey(`${INDEXER}/v2/communities/x`)).toBe(true);
    });

    it("is false for any other host", () => {
      expect(shouldSendServiceKey("https://api.example.com/v2/communities/x")).toBe(false);
      expect(shouldSendServiceKey("https://gapapi.karmahq.xyz.evil.com/x")).toBe(false);
    });

    it("is false when no key is configured", () => {
      vi.stubEnv("INDEXER_SERVICE_KEY", "");
      expect(shouldSendServiceKey(`${INDEXER}/v2/communities/x`)).toBe(false);
    });

    it("is false for relative or malformed URLs", () => {
      expect(shouldSendServiceKey("/v2/communities/x")).toBe(false);
      expect(shouldSendServiceKey(undefined)).toBe(false);
    });
  });

  describe("withServiceKey", () => {
    it("adds the key to indexer requests and keeps existing headers", async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
      await withServiceKey(fetchMock)(`${INDEXER}/v2/communities/x`, {
        headers: { accept: "application/json" },
      });

      const headers = sentHeaders(fetchMock);
      expect(headers.get(INDEXER_SERVICE_KEY_HEADER)).toBe(KEY);
      expect(headers.get("accept")).toBe("application/json");
    });

    it("keeps the headers of a Request input", async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
      const request = new Request(`${INDEXER}/v2/projects`, { headers: { "x-trace": "1" } });
      await withServiceKey(fetchMock)(request);

      const headers = sentHeaders(fetchMock);
      expect(headers.get(INDEXER_SERVICE_KEY_HEADER)).toBe(KEY);
      expect(headers.get("x-trace")).toBe("1");
    });

    it("leaves requests to other hosts untouched", async () => {
      const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
      const init = { headers: { accept: "text/html" } };
      await withServiceKey(fetchMock)("https://example.com/page", init);

      expect(fetchMock).toHaveBeenCalledWith("https://example.com/page", init);
    });
  });

  describe("installIndexerServiceKey (axios)", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    async function headersSentByAxios(
      url: string,
      baseURL?: string
    ): Promise<InternalAxiosRequestConfig["headers"]> {
      let seen: InternalAxiosRequestConfig | undefined;
      await axios.get(url, {
        baseURL,
        adapter: async (config) => {
          seen = config;
          return { data: {}, status: 200, statusText: "OK", headers: {}, config };
        },
      });
      if (!seen) throw new Error("adapter not called");
      return seen.headers;
    }

    it("adds the key to indexer requests made with a baseURL or an absolute URL", async () => {
      installIndexerServiceKey();

      expect(
        (await headersSentByAxios("/v2/communities/x", INDEXER)).get(INDEXER_SERVICE_KEY_HEADER)
      ).toBe(KEY);
      expect(
        (await headersSentByAxios(`${INDEXER}/v2/projects`)).get(INDEXER_SERVICE_KEY_HEADER)
      ).toBe(KEY);
    });

    it("never adds the key to other hosts", async () => {
      installIndexerServiceKey();

      expect(
        (await headersSentByAxios("https://example.com/x")).has(INDEXER_SERVICE_KEY_HEADER)
      ).toBe(false);
    });
  });
});
