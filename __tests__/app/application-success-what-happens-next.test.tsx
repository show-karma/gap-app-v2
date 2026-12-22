import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WhatHappensNext } from "@/app/t/[tenant]/(chrome)/community/[communityId]/(whitelabel)/applications/[applicationId]/success/WhatHappensNext";
import { api } from "@/utilities/api/client";

vi.mock("@/utilities/api/client", () => ({ api: { get: vi.fn() } }));
vi.mock("@/components/Utilities/MarkdownPreview", () => ({
  MarkdownPreview: ({ source }: { source: string }) => <div>{source}</div>,
}));

describe("WhatHappensNext", () => {
  it("renders the program's success page content from the program config response", async () => {
    vi.mocked(api.get).mockResolvedValue({
      programId: "101128",
      applicationConfig: {
        formSchema: {
          settings: { successPageContent: "We are out of office, {{applicantName}}." },
        },
      },
    });

    render(
      await WhatHappensNext({
        programId: "101128",
        communityId: "filecoin",
        hasApplication: true,
        templateVariables: { applicantName: "Artu" },
      })
    );

    expect(screen.getByText("We are out of office, Artu.")).toBeInTheDocument();
    expect(screen.queryByText(/Review Process/)).not.toBeInTheDocument();
  });
});
