import axios from "axios";

/**
 * Identifies this app's server to gap-indexer so its global rate limiter lets
 * server-side reads through (gap-indexer app/config/service-key.ts).
 *
 * On Cloudflare Workers every visitor's server render reaches the indexer from
 * the same few shared egress IPs, so without the key they all share one
 * rate-limit bucket and one crawler can get everyone's renders a 429.
 *
 * Server only: the key is a runtime secret (INDEXER_SERVICE_KEY) and is never
 * sent from the browser. Requests to any other host never carry it.
 */
export const INDEXER_SERVICE_KEY_HEADER = "x-karma-service-key";

const INSTALLED = Symbol.for("karma.indexerServiceKey.installed");

type FetchInput = Parameters<typeof fetch>[0];

function indexerOrigin(): string | null {
  const base = process.env.NEXT_PUBLIC_GAP_INDEXER_URL;
  if (!base) return null;
  try {
    return new URL(base).origin;
  } catch {
    return null;
  }
}

/** The service key, when this is the server and the secret is configured. */
function serviceKey(): string | null {
  if (typeof window !== "undefined") return null;
  return process.env.INDEXER_SERVICE_KEY || null;
}

/** Whether a request to `url` should carry the service key. */
export function shouldSendServiceKey(url: string | URL | undefined): boolean {
  if (!url || !serviceKey()) return false;
  const origin = indexerOrigin();
  if (!origin) return false;
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
}

function urlOf(input: FetchInput): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

/** Wraps `fetchImpl` so requests to the indexer carry the service key. */
export function withServiceKey(fetchImpl: typeof fetch): typeof fetch {
  return (input, init) => {
    const key = serviceKey();
    if (!key || !shouldSendServiceKey(urlOf(input))) return fetchImpl(input, init);
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    headers.set(INDEXER_SERVICE_KEY_HEADER, key);
    return fetchImpl(input, { ...init, headers });
  };
}

/** Resolves an axios request's absolute URL, as axios itself combines them. */
function axiosUrl(baseURL: string | undefined, url: string | undefined): string | undefined {
  if (!url) return baseURL;
  if (/^[a-z][a-z\d+\-.]*:\/\//i.test(url) || !baseURL) return url;
  return `${baseURL.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
}

/**
 * Adds the service key to every server-side request to the indexer, through
 * `fetch` and the default axios instance alike, so the dozens of call sites
 * need no change. Idempotent; called once from instrumentation.ts.
 */
export function installIndexerServiceKey(): void {
  const scope = globalThis as typeof globalThis & { [INSTALLED]?: boolean };
  if (typeof window !== "undefined" || scope[INSTALLED]) return;
  scope[INSTALLED] = true;

  globalThis.fetch = withServiceKey(globalThis.fetch.bind(globalThis));

  axios.interceptors.request.use((config) => {
    const key = serviceKey();
    if (key && shouldSendServiceKey(axiosUrl(config.baseURL, config.url))) {
      config.headers.set(INDEXER_SERVICE_KEY_HEADER, key);
    }
    return config;
  });
}
