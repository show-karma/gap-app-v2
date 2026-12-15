"use client";
import {
  CheckIcon,
  ChevronDownIcon,
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from "@heroicons/react/24/solid";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/utilities/tailwind";

export interface DropdownItem {
  id: string;
  label: string;
  value?: unknown;
  color?: string;
}

interface SelectionSummaryProps {
  selections: { id: string; label: string; isUnknown: boolean }[];
  placeholder: string;
}

const SelectionSummary = ({ selections, placeholder }: SelectionSummaryProps) => {
  if (selections.length === 0) {
    return <span className="truncate text-gray-500 dark:text-zinc-400">{placeholder}</span>;
  }

  return (
    <span className="flex min-w-0 flex-col gap-1 whitespace-normal text-left text-xs leading-tight">
      {selections.map(({ id, label, isUnknown }) => (
        <span key={id} className="flex min-w-0 items-center gap-1">
          {isUnknown && (
            <ExclamationTriangleIcon
              className="h-3 w-3 flex-shrink-0 text-amber-600 dark:text-amber-300"
              aria-hidden="true"
            />
          )}
          <span className="min-w-0 break-words">{label}</span>
        </span>
      ))}
    </span>
  );
};

interface DropdownOptionProps {
  label: string;
  title?: string;
  color?: string;
  isSelected: boolean;
  isUnknown?: boolean;
  disabled: boolean;
  onClick: () => void;
}

const DropdownOption = ({
  label,
  title,
  color,
  isSelected,
  isUnknown = false,
  disabled,
  onClick,
}: DropdownOptionProps) => (
  <Button
    type="button"
    variant="ghost"
    aria-pressed={isSelected}
    title={title}
    disabled={disabled}
    onClick={onClick}
    className={cn(
      "h-auto w-full justify-between whitespace-normal px-3 py-2 text-left font-normal disabled:opacity-100",
      isUnknown && "text-amber-700 hover:text-amber-700 dark:text-amber-300"
    )}
  >
    <span className="flex min-w-0 items-center gap-2 break-words">
      {isUnknown && (
        <ExclamationTriangleIcon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      )}
      {color && (
        <span
          className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
      )}
      {label}
    </span>
    {isSelected && <CheckIcon className="h-4 w-4 flex-shrink-0 text-brand-blue" />}
  </Button>
);

interface MultiSelectDropdownProps {
  items: DropdownItem[];
  selectedIds: string[];
  onChange: (selectedIds: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  label?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  /** Red border without a message under the trigger. */
  invalid?: boolean;
  isLoading?: boolean; // Optional loading state prop
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  /** When true, a selected id with no matching item is still listed (and
   *  removable) instead of being silently hidden. */
  showUnknownSelections?: boolean;
  /** Formats the label of an unknown selection (e.g. shorten a wallet
   *  address). Defaults to showing the raw id. */
  formatUnknownLabel?: (id: string) => string;
  /** Hint shown on hover for unknown selections. */
  unknownSelectionHint?: string;
}

const isMarkedInvalid = (error: string | undefined, invalid: boolean) => Boolean(error) || invalid;

export const MultiSelectDropdown = ({
  items,
  selectedIds,
  onChange,
  placeholder = "Select items",
  searchPlaceholder = "Search...",
  className = "",
  label,
  disabled = false,
  required = false,
  error,
  invalid = false,
  isLoading = false,
  emptyActionLabel,
  onEmptyAction,
  showUnknownSelections = false,
  formatUnknownLabel,
  unknownSelectionHint,
}: MultiSelectDropdownProps) => {
  const isDisabled = disabled || isLoading;
  const isInvalid = isMarkedInvalid(error, invalid);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Maintain local state for selected IDs to handle rapid clicks
  // Sync with prop when it changes
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>(selectedIds);

  useEffect(() => {
    setLocalSelectedIds(selectedIds);
  }, [selectedIds]);

  // Filter items based on search term
  const filteredItems = items.filter((item) =>
    item.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close dropdown when loading starts
  useEffect(() => {
    if (isLoading) {
      setIsOpen(false);
    }
  }, [isLoading]);

  // Reset the search term whenever the dropdown closes so it doesn't carry
  // over to the next time the user opens it.
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm("");
    }
  }, [isOpen]);

  // Toggle an item selection
  const toggleItem = (id: string) => {
    if (isDisabled) return;
    const newSelectedIds = localSelectedIds.includes(id)
      ? localSelectedIds.filter((selectedId) => selectedId !== id)
      : [...localSelectedIds, id];

    // Update local state immediately for responsive UI
    setLocalSelectedIds(newSelectedIds);
    // Notify parent
    onChange(newSelectedIds);
  };

  // Clear all selected items
  const clearAll = () => {
    if (!isDisabled) {
      setLocalSelectedIds([]);
      onChange([]);
    }
  };

  // Get selected item labels for display
  const selectedItems = items.filter((item) => localSelectedIds.includes(item.id));

  // Selected ids that have no matching item — these are "orphan"/unknown
  // selections. They are only surfaced when the consumer opts in, so they're
  // never silently dropped (which would leave them invisible and unremovable).
  const unknownSelectedIds = showUnknownSelections
    ? localSelectedIds.filter((id) => !items.some((item) => item.id === id))
    : [];

  const formatUnknown = (id: string) => formatUnknownLabel?.(id) ?? id;
  const selections = [
    ...selectedItems.map(({ id, label }) => ({ id, label, isUnknown: false })),
    ...unknownSelectedIds.map((id) => ({ id, label: formatUnknown(id), isUnknown: true })),
  ];
  const selectedNames = selections.map((selection) => selection.label).join(", ");
  const hasSelections = selections.length > 0;
  const canOpen = !isLoading && (!disabled || hasSelections);
  const visibleItems = disabled ? selectedItems : filteredItems;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: This div only stops event propagation, it's not interactive
    <div className={cn("w-full", className)} onMouseDown={(e) => e.stopPropagation()}>
      {label && (
        <div className="block text-sm font-bold text-black dark:text-zinc-100 mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </div>
      )}

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            aria-haspopup="dialog"
            aria-invalid={isInvalid}
            aria-label={selectedNames || placeholder}
            disabled={!canOpen}
            title={selectedNames}
            className={cn(
              "h-auto min-h-9 w-full justify-between gap-1.5 border-gray-200 bg-white px-2.5 py-1.5 font-normal dark:border-zinc-700 dark:bg-zinc-800",
              isOpen && "border-brand-blue dark:border-brand-blue",
              isInvalid && "border-red-500 dark:border-red-500"
            )}
          >
            <SelectionSummary selections={selections} placeholder={placeholder} />
            {isLoading ? (
              <span className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600 dark:border-zinc-600 dark:border-t-zinc-300" />
            ) : (
              <ChevronDownIcon
                className={cn(
                  "h-4 w-4 flex-shrink-0 text-gray-500 transition-transform motion-reduce:transition-none dark:text-zinc-400",
                  isOpen && "rotate-180"
                )}
              />
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent align="start" className="p-0">
          {!disabled && (
            <div className="relative p-2">
              <MagnifyingGlassIcon className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-zinc-500" />
              <Input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="h-9 pl-8"
              />
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-2">
            {unknownSelectedIds.map((id) => (
              <DropdownOption
                key={id}
                label={formatUnknown(id)}
                title={`${unknownSelectionHint ?? "Not in the available list"}: ${id}`}
                isSelected
                isUnknown
                disabled={disabled}
                onClick={() => toggleItem(id)}
              />
            ))}
            {visibleItems.map((item) => (
              <DropdownOption
                key={item.id}
                label={item.label}
                color={item.color}
                isSelected={localSelectedIds.includes(item.id)}
                disabled={disabled}
                onClick={() => toggleItem(item.id)}
              />
            ))}
            {!disabled && visibleItems.length === 0 && (
              <div className="px-3 py-2 text-sm text-gray-500 dark:text-zinc-400">
                No items found
              </div>
            )}
          </div>

          {!disabled && (hasSelections || (onEmptyAction && emptyActionLabel)) && (
            <div className="flex items-center justify-between border-t border-gray-200 p-2 dark:border-zinc-700">
              {onEmptyAction && emptyActionLabel && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 px-2 text-brand-blue hover:text-brand-blue"
                  onClick={() => {
                    setIsOpen(false);
                    onEmptyAction();
                  }}
                >
                  <PlusIcon className="h-4 w-4" />
                  {emptyActionLabel}
                </Button>
              )}
              {hasSelections && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto px-2"
                  onClick={clearAll}
                  title="Clear all selections"
                >
                  Clear
                </Button>
              )}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
};
