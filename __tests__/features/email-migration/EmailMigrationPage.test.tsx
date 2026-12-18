import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { installMswLifecycle, server } from "@/__tests__/msw/server";
import { renderWithProviders } from "@/__tests__/utils/render";
import { EmailMigrationPage } from "@/src/features/email-migration/components/EmailMigrationPage";

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    ready: true,
    authenticated: true,
    user: { id: "did:privy:wallet-user" },
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/utilities/auth/token-manager", () => ({
  TokenManager: { getToken: vi.fn().mockResolvedValue("token") },
}));

const API = "*/v2/user/email-migration";
const EMAIL = "grantee@example.com";

const migration = (overrides: object = {}) => ({
  status: "not-started",
  email: null,
  stepsDone: 0,
  stepsFailed: 0,
  canRetry: false,
  ...overrides,
});

const statusIs = (overrides: object) =>
  server.use(http.get(API, () => HttpResponse.json(migration(overrides))));

installMswLifecycle();

describe("EmailMigrationPage", () => {
  it("should only start the move after the code is confirmed and the person reviews what moves", async () => {
    const started = vi.fn();
    statusIs({});
    server.use(
      http.post(`${API}/code`, () => new HttpResponse(null, { status: 204 })),
      http.post(`${API}/verify`, async ({ request }) => {
        const { email, code } = (await request.json()) as { email: string; code: string };
        if (code !== "123456") {
          return HttpResponse.json(
            { message: "This code is wrong or has expired" },
            { status: 400 }
          );
        }
        return HttpResponse.json({
          email,
          accountExists: true,
          projects: [{ uid: "0x1", title: "Storage tools", role: "owner" }],
          communities: [],
          applications: 2,
          reviewerPrograms: 0,
        });
      }),
      http.post(`${API}/start`, () => {
        started();
        return HttpResponse.json(migration({ status: "running", email: EMAIL }), { status: 202 });
      })
    );
    const user = userEvent.setup();
    renderWithProviders(<EmailMigrationPage />);

    await user.type(await screen.findByLabelText("Your email"), EMAIL);
    await user.click(screen.getByRole("button", { name: "Send code" }));

    await user.type(await screen.findByLabelText("Code"), "000000");
    await user.click(screen.getByRole("button", { name: "Confirm email" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This code is wrong or has expired."
    );

    await user.clear(screen.getByLabelText("Code"));
    await user.type(screen.getByLabelText("Code"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirm email" }));

    expect(await screen.findByText(/already has a Karma account/)).toBeInTheDocument();
    expect(screen.getByText("Storage tools")).toBeInTheDocument();
    expect(screen.getByText("2 applications")).toBeInTheDocument();
    expect(screen.queryByText(/Reviewer in/)).not.toBeInTheDocument();
    expect(started).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Migrate to this email" }));
    expect(await screen.findByRole("heading", { name: "Moving your account" })).toHaveFocus();
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("should offer to continue a move that did not finish", async () => {
    statusIs({ status: "incomplete", email: EMAIL, stepsDone: 3, stepsFailed: 1, canRetry: true });
    server.use(
      http.post(`${API}/start`, () =>
        HttpResponse.json(migration({ status: "completed", email: EMAIL, stepsDone: 4 }))
      )
    );
    renderWithProviders(<EmailMigrationPage />);

    expect(await screen.findByText(/1 item could not be moved/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Your account moved" })).toBeInTheDocument();
  });

  it("should not ask for an email from someone who already logs in without a wallet", async () => {
    statusIs({ status: "not-available" });
    renderWithProviders(<EmailMigrationPage />);

    expect(await screen.findByRole("heading", { name: "You're all set" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Your email")).not.toBeInTheDocument();
  });
});
