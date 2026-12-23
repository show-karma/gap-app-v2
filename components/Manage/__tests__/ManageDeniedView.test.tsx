import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ManageDeniedView } from "../ManageDeniedView";

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  params: {} as Record<string, string>,
  authenticated: true,
  isWhitelabel: false,
  permission: { isGuestDueToError: false, isReviewer: false, hasRoleOrHigher: () => false },
  grantee: {} as Record<string, unknown>,
  granteeArgs: undefined as unknown,
  milestone: { isResolving: false, redirectUrl: null as string | null },
}));

vi.mock("next/navigation", () => ({
  useParams: () => h.params,
  useRouter: () => ({ replace: h.replace }),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ authenticated: h.authenticated }) }));
vi.mock("@/utilities/whitelabel-context", () => ({
  useWhitelabel: () => ({ isWhitelabel: h.isWhitelabel }),
}));
vi.mock("@/src/core/rbac/context/permission-context", () => ({
  usePermissionContext: () => h.permission,
}));
vi.mock("@/src/core/rbac/hooks/use-grantee-application-access", () => ({
  useGranteeApplicationAccess: (args: unknown) => {
    h.granteeArgs = args;
    return h.grantee;
  },
}));
vi.mock("@/src/core/rbac/hooks/use-grantee-milestone-redirect", () => ({
  useGranteeMilestoneRedirect: () => h.milestone,
}));
vi.mock("@/src/components/ui/AccessDenied", () => ({
  AccessDenied: () => <div data-testid="access-denied" />,
}));
vi.mock("@/components/Utilities/Spinner", () => ({ Spinner: () => <div data-testid="spinner" /> }));

const APPLICATION_URL = "/community/filecoin/applications/APP-1";
const noGrantee = {
  isResolving: false,
  isGrantee: false,
  isError: false,
  redirect: { kind: "dashboard", url: "/control-center" },
};

const renderView = () =>
  render(<ManageDeniedView communityId="filecoin" communityName="Filecoin" />);

const expectDenied = () => {
  expect(screen.getByTestId("access-denied")).toBeInTheDocument();
  expect(h.replace).not.toHaveBeenCalled();
};

describe("ManageDeniedView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
    h.params = { communityId: "filecoin", programId: "1508_42161" };
    h.authenticated = true;
    h.isWhitelabel = false;
    h.permission = { isGuestDueToError: false, isReviewer: false, hasRoleOrHigher: () => false };
    h.grantee = noGrantee;
    h.milestone = { isResolving: false, redirectUrl: null };
  });

  it("sends a manage application link to that application, keeping the tab", () => {
    window.history.replaceState({}, "", "/?tab=discussion");
    h.params = { ...h.params, applicationId: "APP-1" };
    renderView();

    expect(h.replace).toHaveBeenCalledWith(`${APPLICATION_URL}?tab=discussion`);
    expect(screen.queryByTestId("access-denied")).not.toBeInTheDocument();
  });

  it("stays on the tenant domain in whitelabel mode", () => {
    h.isWhitelabel = true;
    h.params = { ...h.params, applicationId: "APP-1" };
    renderView();

    expect(h.replace).toHaveBeenCalledWith(`${window.location.origin}/applications/APP-1`);
  });

  it("sends a manage milestones link to the applicant's milestones tab", () => {
    h.params = { ...h.params, projectId: "0xproject" };
    h.milestone = { isResolving: false, redirectUrl: `${APPLICATION_URL}?tab=milestones` };
    h.grantee = { ...noGrantee, isGrantee: true };
    renderView();

    expect(h.replace).toHaveBeenCalledWith(`${APPLICATION_URL}?tab=milestones`);
  });

  it("sends an applicant on any other manage page to their application or dashboard", () => {
    h.grantee = { ...noGrantee, isGrantee: true };
    renderView();

    expect(h.replace).toHaveBeenCalledWith("/control-center");
    expect(h.granteeArgs).toMatchObject({ enabled: true, programId: "1508" });
  });

  it("waits for the lookup instead of flashing the denial", () => {
    h.grantee = { ...noGrantee, isResolving: true };
    renderView();

    expect(screen.getByTestId("spinner")).toBeInTheDocument();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it("denies a user with no application", () => {
    renderView();
    expectDenied();
  });

  it("denies when the applicant lookup failed", () => {
    h.grantee = { ...noGrantee, isGrantee: true, isError: true };
    renderView();
    expectDenied();
  });

  it.each([
    ["signed-out visitor", { authenticated: false }, {}],
    ["failed permission lookup", {}, { isGuestDueToError: true }],
    ["reviewer", {}, { isReviewer: true }],
    ["milestone reviewer role", {}, { hasRoleOrHigher: () => true }],
  ])("does not redirect on a %s", (_label, state, permission) => {
    h.params = { ...h.params, applicationId: "APP-1" };
    Object.assign(h, state);
    Object.assign(h.permission, permission);
    renderView();
    expectDenied();
    expect(h.granteeArgs).toMatchObject({ enabled: false });
  });
});
