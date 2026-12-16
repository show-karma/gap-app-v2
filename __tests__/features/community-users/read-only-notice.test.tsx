import { act, render, screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { StrictMode } from "react";
import toast from "react-hot-toast";
import { ReadOnlyToaster } from "@/src/features/community-users/components/ReadOnlyToaster";
import { api } from "@/utilities/api/client";
import { createAuthenticatedApiClient } from "@/utilities/auth/api-client";
import { noteShadowWriteRefused } from "@/utilities/auth/shadow-session";

vi.unmock("react-hot-toast");

const NOTICE = "Nothing can be changed while viewing as another user";
const refuse = () => noteShadowWriteRefused({ error: "ShadowSessionReadOnly" });

const Tab = () => (
  <StrictMode>
    <ReadOnlyToaster position="top-right" />
  </StrictMode>
);

describe("read-only notice", () => {
  beforeAll(() => {
    window.matchMedia ??= vi.fn().mockReturnValue({ matches: false });
  });
  afterEach(() => act(() => toast.remove()));

  it("shows even when the screen says nothing itself", async () => {
    render(<Tab />);
    act(refuse);
    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
  });

  it("replaces the generic error of the same action", async () => {
    render(<Tab />);
    act(refuse);
    act(() => void toast.error("Failed to post comment. Please try again."));
    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    expect(screen.queryByText(/Failed to post/)).not.toBeInTheDocument();
  });

  it("keeps errors that have nothing to do with a refused write", async () => {
    render(<Tab />);
    act(() => noteShadowWriteRefused({ error: "Forbidden" }));
    act(() => void toast.error("Failed to load"));
    expect(await screen.findByText("Failed to load")).toBeInTheDocument();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  describe("when the indexer refuses a write", () => {
    const server = setupServer(
      http.post("*/v2/anything", () =>
        HttpResponse.json({ error: "ShadowSessionReadOnly" }, { status: 403 })
      )
    );
    beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
    afterAll(() => server.close());

    it.each([
      ["the api client", () => api.post("/v2/anything", {})],
      [
        "the authenticated client",
        () => createAuthenticatedApiClient("http://localhost:4000").post("/v2/anything", {}),
      ],
    ])("shows for a write sent through %s", async (_name, write) => {
      render(<Tab />);
      await act(async () => {
        await expect(write()).rejects.toThrow();
      });
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    });
  });
});
