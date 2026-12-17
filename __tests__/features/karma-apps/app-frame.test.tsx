import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppSession } from "@/services/karma-apps.service";
import { AppFrame } from "@/src/features/karma-apps/components/app-frame";

vi.mock("@/utilities/enviromentVars", () => ({
  envVars: { NEXT_PUBLIC_GAP_INDEXER_URL: "https://indexer.test" },
}));

function createSession(overrides: Partial<AppSession> = {}): AppSession {
  return {
    token: "kapp_first",
    expiresAt: "2026-12-17T10:15:00Z",
    scopes: [],
    app: { id: "app-1", slug: "board", name: "Board" },
    bundle: {
      versionId: "v1",
      script: "x",
      scriptSha256: `${"A".repeat(43)}=`,
      style: null,
      styleSha256: null,
    },
    context: { communityId: "0xc", appId: "app-1", versionId: "v1", viewer: { address: "0xu" } },
    ...overrides,
  };
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

function setup(renew = vi.fn().mockResolvedValue(null)) {
  const onReady = vi.fn();
  render(
    <AppFrame session={createSession()} srcDoc="<p>app</p>" renew={renew} onReady={onReady} />
  );
  const frame = screen.getByTitle("Board") as HTMLIFrameElement;
  const frameWindow = frame.contentWindow as Window;
  const postToPage = vi.spyOn(frameWindow, "postMessage");
  const send = (data: unknown, source: Window | null = frameWindow) =>
    act(() => {
      window.dispatchEvent(new MessageEvent("message", { data, source }));
    });
  const responses = () =>
    postToPage.mock.calls.map(([message]) => message).filter((m) => m?.type === "karma:response");
  return { frame, frameWindow, postToPage, send, responses, onReady, renew };
}

const request = (id: number, method = "GET") => ({
  type: "karma:request",
  id,
  method,
  path: "/v2/communities/0xc/collections/notes/records",
  ...(method === "GET" ? {} : { body: { a: 1 } }),
});

describe("AppFrame", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("runs the app in a frame sandboxed to scripts only", () => {
    const { frame } = setup();

    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
    expect(frame.getAttribute("srcdoc")).toBe("<p>app</p>");
  });

  it("hands the app its context once the frame loads", () => {
    const { frame, postToPage } = setup();

    fireEvent.load(frame);

    expect(postToPage).toHaveBeenCalledWith(
      { type: "karma:init", context: createSession().context },
      "*"
    );
  });

  it("ignores messages from any window but the app's frame", async () => {
    const { send } = setup();

    send(request(1), window);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("makes the app's call with the app token and answers it", async () => {
    fetchMock.mockResolvedValue(json(200, { records: [] }));
    const { send, responses } = setup();

    send(request(1));

    await waitFor(() => expect(responses()).toHaveLength(1));
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer kapp_first");
    expect(fetchMock.mock.calls[0][1].credentials).toBe("omit");
    expect(responses()[0]).toEqual({
      type: "karma:response",
      id: 1,
      status: 200,
      body: { records: [] },
    });
  });

  it("renews the token once and retries when the API refuses it", async () => {
    fetchMock.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(200, { ok: true }));
    const renew = vi.fn().mockResolvedValue("kapp_second");
    const { send, responses } = setup(renew);

    send(request(2));

    await waitFor(() => expect(responses()).toHaveLength(1));
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer kapp_second");
    expect(responses()[0].status).toBe(200);
  });

  it("answers a malformed request with 400 without calling the API", async () => {
    const { send, responses } = setup();

    send({ type: "karma:request", id: 3, method: "GET", path: "/v2/../user/api-keys" });

    await waitFor(() => expect(responses()).toHaveLength(1));
    expect(responses()[0].status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports when the app is ready", () => {
    const { send, onReady } = setup();

    send({ type: "karma:ready" });

    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it("pauses a burst of writes behind Karma's confirmation, and refuses them when stopped", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json(200, {})));
    const { send, responses } = setup();

    for (let id = 1; id <= 20; id += 1) {
      send(request(id, "PATCH"));
      await waitFor(() => expect(responses()).toHaveLength(id));
    }
    send(request(21, "PATCH"));
    expect(await screen.findByText(/keep making changes/)).toBeInTheDocument();
    expect(responses()).toHaveLength(20);

    fireEvent.click(screen.getByRole("button", { name: "Stop changes" }));

    await waitFor(() => expect(responses()).toHaveLength(21));
    expect(responses()[20]).toMatchObject({ id: 21, status: 403 });
    expect(fetchMock).toHaveBeenCalledTimes(20);
  });

  it("answers 429 beyond 16 calls in flight at once", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const { send, responses } = setup();

    for (let id = 1; id <= 17; id += 1) send(request(id));

    await waitFor(() => expect(responses()).toHaveLength(1));
    expect(responses()[0]).toMatchObject({ id: 17, status: 429 });
  });
});
