import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BentoGrid } from "@/components/Pages/Dashboard/v3/BentoGrid";
import type { DashModule } from "@/components/Pages/Dashboard/v3/module";

// The route Link resolves hrefs through a url builder / community context that
// isn't relevant here — render it as a plain anchor so we can assert the href.
vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({
    href,
    children,
    className,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ),
}));

const makeModule = (
  key: string,
  label: string,
  status: DashModule["status"] = "ready"
): DashModule => ({
  key,
  label,
  icon: "rocket",
  status,
  summary: { big: 3, rows: [] },
  empty: { prompt: "", cta: { label: "" } },
  render: () => <div>{label} DETAIL</div>,
});

describe("BentoGrid", () => {
  it("links the advisor tile to its own page", () => {
    render(<BentoGrid modules={[makeModule("advisor", "Funder research")]} />);

    expect(screen.getByRole("link", { name: /Funder research/i })).toHaveAttribute(
      "href",
      "/control-center/advisor"
    );
  });

  it("renders list tiles as sections with no link to a separate page", () => {
    const modules = [
      makeModule("projects", "Your projects"),
      makeModule("reviews", "Your reviews"),
    ];
    render(<BentoGrid modules={modules} />);

    expect(screen.getByRole("region", { name: "Your projects" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your reviews" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByText(/DETAIL/)).not.toBeInTheDocument();
  });

  it("renders a loading tile as a skeleton", () => {
    render(<BentoGrid modules={[makeModule("communities", "Your communities", "loading")]} />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(document.querySelector('[data-comment-anchor="tile-communities"]')).toBeInTheDocument();
  });
});
