import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGet, mockPost } = vi.hoisted(() => ({ mockGet: vi.fn(), mockPost: vi.fn() }));
vi.mock("@/utilities/api/client", () => ({ api: { get: mockGet, post: mockPost } }));

import { listInstalledApps, openAppSession } from "@/services/karma-apps.service";

describe("karma apps service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the community's installs that the viewer may open", async () => {
    mockGet.mockResolvedValue({
      installs: [{ installId: "i", appId: "a", slug: "s", name: "n", slot: "community-page" }],
    });

    const installs = await listInstalledApps("my-dao");

    expect(mockGet).toHaveBeenCalledWith(
      "/v2/communities/my-dao/app-installs",
      expect.objectContaining({ schema: expect.anything() })
    );
    expect(installs).toHaveLength(1);
  });

  it("opens a session with the user's own login", async () => {
    mockPost.mockResolvedValue({ token: "kapp_x" });

    await openAppSession("install-1");

    expect(mockPost).toHaveBeenCalledWith(
      "/v2/app-installs/install-1/sessions",
      undefined,
      expect.objectContaining({ schema: expect.anything() })
    );
  });
});
