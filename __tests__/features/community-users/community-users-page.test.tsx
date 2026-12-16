import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommunityUsersPage } from "@/src/features/community-users/components/CommunityUsersPage";
import { lastSignInLabel } from "@/src/features/community-users/labels";
import { getCommunityUsers } from "@/src/features/community-users/services/community-users.service";
import type { CommunityUser } from "@/src/features/community-users/types";
import { HttpError } from "@/utilities/api/errors";
import { writeShadowSession } from "@/utilities/auth/shadow-session";

const access = vi.hoisted(() => ({ value: { hasAccess: true, isLoading: false } }));
const url = vi.hoisted(() => ({ search: "" }));

// nuqs v1 has no testing adapter: keep its parsers, hold the values in state.
vi.mock("nuqs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("nuqs")>();
  const { useState } = await import("react");
  type Parser = { defaultValue?: unknown; parse: (value: string) => unknown };
  return {
    ...actual,
    useQueryStates: (parsers: Record<string, Parser>) => {
      const [values, setValues] = useState<Record<string, unknown>>(() =>
        Object.fromEntries(
          Object.keys(parsers).map((key) => {
            const raw = new URLSearchParams(url.search).get(key);
            return [key, raw === null ? null : parsers[key].parse(raw)];
          })
        )
      );
      return [
        Object.fromEntries(
          Object.entries(values).map(([key, value]) => [
            key,
            value ?? parsers[key].defaultValue ?? null,
          ])
        ),
        (next: Record<string, unknown>) => setValues((current) => ({ ...current, ...next })),
      ];
    },
  };
});

vi.mock("@/hooks/communities/useCommunityAdminAccess", () => ({
  useCommunityAdminAccess: () => access.value,
}));
vi.mock("@/src/components/ui/AccessDenied", () => ({
  AccessDenied: () => <p>Access denied</p>,
}));
vi.mock("@/src/features/community-users/services/community-users.service", () => ({
  getCommunityUsers: vi.fn(),
}));

const listUsers = vi.mocked(getCommunityUsers);

const createSignIn = (
  overrides: Partial<NonNullable<CommunityUser["signIn"]>> = {}
): NonNullable<CommunityUser["signIn"]> => ({
  loginMethods: ["email", "google"],
  wallets: [],
  lastLogin: { method: "google", wallet: null, at: "2026-11-30T21:36:00.000Z" },
  ...overrides,
});

const createUser = (overrides: Partial<CommunityUser> = {}): CommunityUser => ({
  address: "0x1111111111111111111111111111111111111111",
  name: "Molly",
  email: "molly@example.com",
  signIn: createSignIn(),
  loginLookupFailed: false,
  roles: ["application-reviewer", "applicant"],
  shadowRefusal: null,
  ...overrides,
});

const pageOf = (payload: CommunityUser[], adminsComplete = true) => ({
  payload,
  pagination: { totalCount: payload.length, page: 1, limit: 25, totalPages: 1 },
  signInOptions: [
    { value: "email", count: 2 },
    { value: "wallet:metamask", count: 1 },
  ],
  adminsComplete,
});

function renderPage(searchParams = "") {
  url.search = searchParams;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CommunityUsersPage communityId="filecoin" />
    </QueryClientProvider>
  );
}

const rowOf = async (name: string) => {
  const row = (await screen.findByText(name)).closest("tr");
  if (!row) throw new Error(`no row for ${name}`);
  return within(row);
};

describe("CommunityUsersPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.value = { hasAccess: true, isLoading: false };
  });

  it("shows who a person is, how they sign in and every role", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()]));
    renderPage();

    const row = await rowOf("Molly");
    expect(row.getByText("molly@example.com")).toBeInTheDocument();
    expect(row.getByText("Email, Google")).toBeInTheDocument();
    expect(row.getByText("with Google")).toBeInTheDocument();
    expect(row.getByText(lastSignInLabel("2026-11-30T21:36:00.000Z"))).toBeInTheDocument();
    expect(row.getByText("Application reviewer")).toBeInTheDocument();
    expect(row.getByText("Applicant")).toBeInTheDocument();
  });

  it("opens Shadow in a new tab that cannot reach this one", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()]));
    renderPage();

    const link = await screen.findByRole("link", { name: /shadow molly/i });
    expect(link).toHaveAttribute(
      "href",
      "/community/filecoin/manage/users/shadow/0x1111111111111111111111111111111111111111"
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it.each([
    ["self", "You"],
    ["staff", "Karma staff"],
    ["community-admin", "Community admin"],
  ] as const)("offers no Shadow for %s", async (shadowRefusal, label) => {
    listUsers.mockResolvedValue(pageOf([createUser({ shadowRefusal })]));
    renderPage();

    expect((await rowOf("Molly")).getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /shadow/i })).not.toBeInTheDocument();
  });

  it.each([
    [{ signIn: createSignIn({ lastLogin: null }) }, "Never signed in"],
    [{ signIn: null }, "No account yet"],
    [{ signIn: null, loginLookupFailed: true }, "Could not be checked"],
  ])("does not confuse the reasons a sign-in is missing (%#)", async (overrides, text) => {
    listUsers.mockResolvedValue(pageOf([createUser(overrides)]));
    renderPage();

    expect((await rowOf("Molly")).getByText(text)).toBeInTheDocument();
  });

  it("searches from the first page", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()]));
    renderPage("?page=3");
    await screen.findByText("Molly");

    await userEvent.type(screen.getByLabelText("Search users"), "mol");

    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        "filecoin",
        { page: 1, search: "mol", role: null, signIn: null, sort: "name" },
        expect.anything()
      )
    );
  });

  it("names the wallet a person signs in with", async () => {
    listUsers.mockResolvedValue(
      pageOf([
        createUser({
          signIn: createSignIn({
            loginMethods: ["email", "wallet"],
            wallets: ["metamask"],
            lastLogin: { method: "wallet", wallet: "metamask", at: "2026-11-30T21:36:00.000Z" },
          }),
        }),
      ])
    );
    renderPage();

    const row = await rowOf("Molly");
    expect(row.getByText("Email, MetaMask")).toBeInTheDocument();
    expect(row.getByText("with MetaMask")).toBeInTheDocument();
  });

  it("asks for the filter and order in the URL, and shows them", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()]));
    renderPage("?signIn=wallet:metamask&sort=last-login");

    await screen.findByText("Molly");
    expect(listUsers).toHaveBeenCalledWith(
      "filecoin",
      { page: 1, search: "", role: null, signIn: "wallet:metamask", sort: "last-login" },
      expect.anything()
    );
    expect(screen.getByLabelText("Filter by sign-in")).toHaveTextContent("MetaMask (1)");
    expect(screen.getByLabelText("Sort users")).toHaveTextContent("Most recent sign-in");
  });

  it("orders by last sign-in from the column header", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()]));
    renderPage();
    await screen.findByText("Molly");

    await userEvent.click(screen.getByRole("button", { name: "Last sign-in" }));

    await waitFor(() =>
      expect(listUsers).toHaveBeenLastCalledWith(
        "filecoin",
        expect.objectContaining({ sort: "last-login", page: 1 }),
        expect.anything()
      )
    );
    expect(screen.getByRole("columnheader", { name: "Last sign-in" })).toHaveAttribute(
      "aria-sort",
      "descending"
    );
  });

  it.each([
    ["2026-12-16T08:00:00", "Today"],
    ["2026-12-15T23:59:00", "Yesterday"],
    ["2026-12-11T10:00:00", "5 days ago"],
    ["2026-12-01T10:00:00", "Dec 1, 2026"],
  ])("shows a sign-in at %s as %s", (at, label) => {
    expect(lastSignInLabel(at, new Date("2026-12-16T09:00:00").getTime())).toBe(label);
  });

  describe("when the list is refused", () => {
    const refuse = (status: number) =>
      listUsers.mockRejectedValue(new HttpError(status, { endpoint: "/x", method: "GET" }));

    afterEach(() => window.sessionStorage.clear());

    it("says a shadow tab cannot show it, and offers no retry", async () => {
      writeShadowSession({
        token: "kshadow_abc",
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        communityId: "filecoin",
        target: { address: "0xa", linkedAddresses: ["0xa"], name: null, email: null },
      });
      refuse(401);
      renderPage();

      expect(
        await screen.findByText("This list is not available while viewing as another user.")
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    });

    it("names the missing permission in an ordinary tab", async () => {
      refuse(403);
      renderPage();

      expect(
        await screen.findByText("Only admins of this community can see its users.")
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    });

    it("keeps the retry for a failure on our side", async () => {
      refuse(500);
      renderPage();

      expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    });
  });

  it("says when community admins are missing from the list", async () => {
    listUsers.mockResolvedValue(pageOf([createUser()], false));
    renderPage();

    expect(await screen.findByText(/community admins could not be loaded/i)).toBeInTheDocument();
  });

  it("tells an empty community from filters that match no one", async () => {
    listUsers.mockResolvedValue(pageOf([]));
    const { unmount } = renderPage();
    expect(await screen.findByText("No users yet")).toBeInTheDocument();
    unmount();

    renderPage("?role=applicant");
    expect(await screen.findByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });

  it("offers a retry when the list fails", async () => {
    listUsers.mockRejectedValueOnce(new Error("down"));
    renderPage();

    const retry = await screen.findByRole("button", { name: "Try again" });
    listUsers.mockResolvedValue(pageOf([createUser()]));
    await userEvent.click(retry);

    expect(await screen.findByText("Molly")).toBeInTheDocument();
  });

  it("asks for nothing until access is known, and denies without it", () => {
    access.value = { hasAccess: false, isLoading: true };
    const { unmount } = renderPage();
    expect(screen.queryByText("Access denied")).not.toBeInTheDocument();
    unmount();

    access.value = { hasAccess: false, isLoading: false };
    renderPage();
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(listUsers).not.toHaveBeenCalled();
  });
});
