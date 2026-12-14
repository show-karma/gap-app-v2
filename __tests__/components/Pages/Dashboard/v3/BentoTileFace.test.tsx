import { fireEvent, render, screen } from "@testing-library/react";
import { Eye } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { TileFace } from "@/components/Pages/Dashboard/v3/BentoTileFace";
import type { DashModule } from "@/components/Pages/Dashboard/v3/module";
import type { TileRow } from "@/components/Pages/Dashboard/v3/primitives";

vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const row = (slug: string): TileRow => ({
  icon: Eye,
  label: slug,
  href: `/community/${slug}/manage/action-items`,
  subItems: {
    defaultExpanded: false,
    items: [
      { label: "All programs · Community Admin", href: `/community/${slug}/manage/action-items` },
    ],
  },
});

const tile = (rows: TileRow[]): DashModule => ({
  key: "reviews",
  label: "Your reviews",
  icon: "eye",
  status: "ready",
  summary: { big: 0, rows },
  empty: { prompt: "x", cta: { label: "x" } },
});

describe("TileFace", () => {
  it("keeps a row's expanded state with its community when rows reorder", () => {
    const { rerender } = render(<TileFace module={tile([row("alpha"), row("beta")])} />);
    fireEvent.click(screen.getByRole("button", { name: "Show programs for alpha" }));

    rerender(<TileFace module={tile([row("beta"), row("alpha")])} />);

    expect(screen.getByRole("button", { name: "Show programs for alpha" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(screen.getByRole("button", { name: "Show programs for beta" })).toHaveAttribute(
      "aria-expanded",
      "false"
    );
  });
});
