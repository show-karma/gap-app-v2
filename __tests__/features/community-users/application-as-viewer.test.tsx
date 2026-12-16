import { render, screen } from "@testing-library/react";
import { ApplicationAsViewer } from "@/src/features/applications/components/ApplicationAsViewer";
import { useApplication } from "@/src/features/applications/hooks/use-application";
import type { Application } from "@/types/whitelabel-entities";

const bridge = vi.hoisted(() => ({ value: {} as { viewAsAddress?: string } }));

vi.mock("@/contexts/privy-bridge-context", () => ({ usePrivyBridge: () => bridge.value }));
vi.mock("@/src/features/applications/hooks/use-application", () => ({ useApplication: vi.fn() }));

const createApplication = (status: string) =>
  ({ referenceNumber: "APP-1", status }) as unknown as Application;

const read = (application: Application | null, isLoading = false) =>
  vi.mocked(useApplication).mockReturnValue({
    application,
    isLoading,
    error: null,
    refetch: vi.fn(),
  } as unknown as ReturnType<typeof useApplication>);

const renderViewer = (
  application: Application | null = createApplication("read with the admin's cookie")
) =>
  render(
    <ApplicationAsViewer
      communityId="filecoin"
      applicationId="APP-1"
      application={application}
      unavailable={<p>Sign in to view it</p>}
    >
      {(application) => <p>{application.status}</p>}
    </ApplicationAsViewer>
  );

describe("ApplicationAsViewer", () => {
  it("uses the server's copy outside a shadow tab", () => {
    bridge.value = {};
    read(null);
    renderViewer();

    expect(screen.getByText("read with the admin's cookie")).toBeInTheDocument();
  });

  it.each([
    ["while the target's copy loads", null, true],
    ["when the target cannot open it", null, false],
    ["once the target's copy arrives", createApplication("read as the target"), false],
  ])("never shows the admin's copy in a shadow tab: %s", (_name, application, isLoading) => {
    bridge.value = { viewAsAddress: "0xtarget" };
    read(application, isLoading);
    renderViewer();

    expect(screen.queryByText("read with the admin's cookie")).not.toBeInTheDocument();
    if (application) expect(screen.getByText("read as the target")).toBeInTheDocument();
  });

  it("reads as the target even when the server could not read it at all", () => {
    bridge.value = { viewAsAddress: "0xtarget" };
    read(createApplication("read as the target"));
    renderViewer(null);

    expect(screen.getByText("read as the target")).toBeInTheDocument();
  });

  it("keeps the usual message outside a shadow tab", () => {
    bridge.value = {};
    read(null);
    renderViewer(null);

    expect(screen.getByText("Sign in to view it")).toBeInTheDocument();
  });
});
