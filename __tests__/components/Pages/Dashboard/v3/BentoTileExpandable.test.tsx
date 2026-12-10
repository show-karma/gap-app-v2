import { fireEvent, render, screen, within } from "@testing-library/react";
import { Rocket } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { BentoTileExpandable } from "@/components/Pages/Dashboard/v3/BentoTileExpandable";
import type { DashModule } from "@/components/Pages/Dashboard/v3/module";

vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const rows = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    icon: Rocket,
    label: `Project ${i + 1}`,
    href: `/p/${i + 1}`,
  }));

const makeModule = (overrides: Partial<DashModule> = {}): DashModule => ({
  key: "projects",
  label: "Your projects",
  rowNoun: "project",
  icon: "rocket",
  status: "ready",
  summary: { big: 3, rows: rows(3) },
  empty: { prompt: "Create a project.", cta: { label: "Create project" } },
  ...overrides,
});

const listItems = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("BentoTileExpandable", () => {
  it("shows up to four rows with no toggle", () => {
    render(<BentoTileExpandable module={makeModule({ summary: { big: 4, rows: rows(4) } })} />);

    expect(listItems()).toHaveLength(4);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows a group heading once above its rows", () => {
    const grouped = rows(3).map((row, i) => ({ ...row, group: i < 2 ? "Kernel" : "Batch 3" }));
    render(<BentoTileExpandable module={makeModule({ summary: { big: 3, rows: grouped } })} />);

    expect(listItems().map((item) => item.textContent)).toEqual([
      "KernelProject 1",
      "Project 2",
      "Batch 3Project 3",
    ]);
  });

  it("expands to every row and collapses back", () => {
    render(<BentoTileExpandable module={makeModule({ summary: { big: 9, rows: rows(9) } })} />);

    expect(listItems()).toHaveLength(4);
    const toggle = screen.getByRole("button", { name: /view all 9 projects/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(listItems()).toHaveLength(9);
    expect(screen.getByRole("button", { name: /show fewer/i })).toHaveAttribute(
      "aria-expanded",
      "true"
    );

    fireEvent.click(screen.getByRole("button", { name: /show fewer/i }));
    expect(listItems()).toHaveLength(4);
  });

  it("scrolls inside the tile once the opened list passes twelve rows", () => {
    render(<BentoTileExpandable module={makeModule({ summary: { big: 30, rows: rows(30) } })} />);

    fireEvent.click(screen.getByRole("button", { name: /view all 30 projects/i }));

    const list = screen.getByRole("list", { name: "All your projects" });
    expect(list).toHaveAttribute("tabindex", "0");
    expect(list.className).toContain("overflow-y-auto");
  });

  it("does not scroll inside the tile for twelve rows or fewer", () => {
    render(<BentoTileExpandable module={makeModule({ summary: { big: 12, rows: rows(12) } })} />);

    fireEvent.click(screen.getByRole("button", { name: /view all 12 projects/i }));

    expect(screen.getByRole("list").className).not.toContain("overflow-y-auto");
  });

  it("says how many were loaded when the total is larger", () => {
    render(
      <BentoTileExpandable
        module={makeModule({ summary: { big: 80, rows: rows(3), rowsTotal: 80 } })}
      />
    );

    expect(screen.getByText("Showing 3 of 80 projects")).toBeInTheDocument();
  });

  it("offers a retry when the section fails to load", () => {
    const onRetry = vi.fn();
    render(<BentoTileExpandable module={makeModule({ status: "error", onRetry })} />);

    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("links the empty-state action when it has a destination", () => {
    render(
      <BentoTileExpandable
        module={makeModule({
          status: "empty",
          empty: { prompt: "Nothing yet.", cta: { label: "Explore programs", href: "/registry" } },
        })}
      />
    );

    expect(screen.getByRole("link", { name: /explore programs/i })).toHaveAttribute(
      "href",
      "/registry"
    );
  });

  it("opens rows with reviewed programs and keeps admin-only rows collapsed", () => {
    const AI = "/community/optimism/manage/action-items";
    const adminEntry = { label: "All programs · Community Admin", href: AI };
    const summary = {
      big: 2,
      rows: [
        {
          icon: Rocket,
          label: "Optimism",
          href: "/community/optimism/manage/funding-platform",
          badge: { tone: "amber" as const, label: "2 to review" },
          badgeHref: AI,
          subItems: {
            defaultExpanded: true,
            items: [{ label: "Season 8", href: `${AI}?programId=12` }, adminEntry],
          },
        },
        {
          icon: Rocket,
          label: "Celo",
          href: "/community/celo/manage/action-items",
          subItems: { defaultExpanded: false, items: [adminEntry] },
        },
      ],
    };
    render(<BentoTileExpandable module={makeModule({ summary })} />);

    const optimism = screen.getByRole("button", { name: "Show programs for Optimism" });
    const celo = screen.getByRole("button", { name: "Show programs for Celo" });
    expect(optimism).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Optimism" })).toHaveAttribute(
      "href",
      "/community/optimism/manage/funding-platform"
    );
    expect(screen.getByRole("link", { name: "2 to review" })).toHaveAttribute("href", AI);
    expect(celo).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Season 8" })).toHaveAttribute(
      "href",
      `${AI}?programId=12`
    );
    expect(screen.getAllByRole("link", { name: "All programs · Community Admin" })).toHaveLength(1);

    fireEvent.click(optimism);
    expect(optimism).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Season 8" })).not.toBeInTheDocument();

    fireEvent.click(celo);
    expect(celo).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "All programs · Community Admin" })).toHaveAttribute(
      "href",
      AI
    );
  });
});
