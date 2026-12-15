import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { type DropdownItem, MultiSelectDropdown } from "../MultiSelectDropdown";

describe("MultiSelectDropdown", () => {
  const items: DropdownItem[] = [
    { id: "0x1111", label: "John Doe" },
    { id: "0x2222", label: "Jane Smith" },
  ];

  const orphanId = "0xa97bcd2f7e40daa8218f94f55b57ab09ec24cde0";

  describe("known selections", () => {
    it("shows every selected label without opening the dropdown", () => {
      render(
        <MultiSelectDropdown items={items} selectedIds={["0x1111", "0x2222"]} onChange={vi.fn()} />
      );

      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(screen.getByText("Jane Smith")).toBeInTheDocument();
    });

    it("lets a read-only viewer open the full selection without editing it", () => {
      const onChange = vi.fn();
      render(
        <MultiSelectDropdown
          items={[...items, { id: "0x3333", label: "Bob Wilson" }]}
          selectedIds={["0x1111", "0x2222"]}
          onChange={onChange}
          disabled
        />
      );

      fireEvent.click(screen.getByRole("combobox"));

      fireEvent.click(screen.getByRole("button", { name: "Jane Smith" }));
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.queryByText("Bob Wilson")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    });
  });

  describe("invalid", () => {
    it("marks the trigger invalid with a red border and no message", () => {
      render(<MultiSelectDropdown items={items} selectedIds={[]} onChange={vi.fn()} invalid />);

      const trigger = screen.getByRole("combobox");
      expect(trigger).toHaveAttribute("aria-invalid", "true");
      expect(trigger.className).toContain("border-red-500");
      expect(screen.queryByText(/./, { selector: "p.text-red-500" })).not.toBeInTheDocument();
    });
  });

  describe("unknown/orphan selections", () => {
    it("hides a selected id with no matching item by default", () => {
      render(
        <MultiSelectDropdown
          items={items}
          selectedIds={[orphanId]}
          onChange={vi.fn()}
          placeholder="Select items"
        />
      );

      expect(screen.queryByText(orphanId)).not.toBeInTheDocument();
      expect(screen.getByText("Select items")).toBeInTheDocument();
    });

    it("shows an orphan selection when showUnknownSelections is on", () => {
      render(
        <MultiSelectDropdown
          items={items}
          selectedIds={[orphanId]}
          onChange={vi.fn()}
          showUnknownSelections
        />
      );

      // Raw id is shown when no label formatter is provided.
      expect(screen.getByText(orphanId)).toBeInTheDocument();
    });

    it("applies the label formatter to orphan selections", () => {
      const formatUnknownLabel = (id: string) => `${id.slice(0, 6)}...${id.slice(-6)}`;
      render(
        <MultiSelectDropdown
          items={items}
          selectedIds={[orphanId]}
          onChange={vi.fn()}
          showUnknownSelections
          formatUnknownLabel={formatUnknownLabel}
        />
      );

      expect(screen.getByText("0xa97b...24cde0")).toBeInTheDocument();
      expect(screen.queryByText(orphanId)).not.toBeInTheDocument();
    });

    it("keeps orphan selections removable and reports the remaining ids", () => {
      const onChange = vi.fn();
      render(
        <MultiSelectDropdown
          items={items}
          selectedIds={["0x1111", orphanId]}
          onChange={onChange}
          showUnknownSelections
        />
      );

      fireEvent.click(screen.getByRole("combobox"));
      fireEvent.click(screen.getByRole("button", { name: orphanId }));

      expect(onChange).toHaveBeenCalledWith(["0x1111"]);
    });

    it("lists both known and orphan selections when opened", () => {
      render(
        <MultiSelectDropdown
          items={items}
          selectedIds={["0x1111", orphanId]}
          onChange={vi.fn()}
          showUnknownSelections
        />
      );

      fireEvent.click(screen.getByRole("combobox"));

      expect(screen.getByRole("button", { name: "John Doe" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: orphanId })).toBeInTheDocument();
    });
  });
});
