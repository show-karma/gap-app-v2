import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { useApplication } from "@/src/features/applications/hooks/use-application";
import type { Application } from "@/types/whitelabel-entities";
import { api } from "@/utilities/api/client";

const bridge = vi.hoisted(() => ({ value: {} as { viewAsAddress?: string } }));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ authenticated: true, ready: true }) }));
vi.mock("@/contexts/privy-bridge-context", () => ({ usePrivyBridge: () => bridge.value }));
vi.mock("@/utilities/api/client", () => ({ api: { get: vi.fn() } }));

const serverRendered = { referenceNumber: "APP-1", status: "admin view" } as unknown as Application;
const asTarget = { referenceNumber: "APP-1", status: "target view" } as unknown as Application;

const renderApplication = () =>
  renderHook(() => useApplication("filecoin", "APP-1", { initialData: serverRendered }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

describe("useApplication with server-rendered data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue(asTarget);
  });

  it("reads the application again as the target in a shadow tab", async () => {
    bridge.value = { viewAsAddress: "0xtarget" };
    const { result } = renderApplication();

    expect(result.current.application).toBeNull();
    await waitFor(() => expect(result.current.application).toEqual(asTarget));
  });

  it("starts from the server's data everywhere else", () => {
    bridge.value = {};
    const { result } = renderApplication();

    expect(result.current.application).toEqual(serverRendered);
    expect(api.get).not.toHaveBeenCalled();
  });
});
