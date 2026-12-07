"use client";

import { CheckIcon, ChevronDownIcon } from "@heroicons/react/20/solid";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/utilities/tailwind";

export interface InboxSelectOption<T extends string> {
  key: T | null;
  label: string;
  count: number;
  dotClass?: string;
}

interface InboxSelectFilterProps<T extends string> {
  name: string;
  options: InboxSelectOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
}

/**
 * The select-style control every row of the Filters menu uses, so the menu
 * reads as one column of like controls. The first option is "All".
 */
export function InboxSelectFilter<T extends string>({
  name,
  options,
  value,
  onChange,
}: InboxSelectFilterProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.key === value) ?? options[0];
  const active = selected.key !== null;

  const choose = (next: T | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={active ? "secondary" : "outline"}
          size="chip"
          aria-label={`Filter by ${name}: ${selected.label}`}
          className={cn(
            "font-medium focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2",
            active && "border border-primary-500 text-primary-700 dark:text-primary-300"
          )}
        >
          {selected.dotClass && (
            <span
              className={cn("h-1.5 w-1.5 shrink-0 rounded-full", selected.dotClass)}
              aria-hidden="true"
            />
          )}
          <span className="truncate">{selected.label}</span>
          <span className="ml-auto shrink-0 tabular-nums text-xs text-gray-500 dark:text-zinc-400">
            {selected.count}
          </span>
          <ChevronDownIcon className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-64 p-0">
        <Command>
          <CommandList>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.key ?? "all"}
                  value={option.label}
                  onSelect={() => choose(option.key)}
                >
                  <CheckIcon
                    className={cn(
                      "mr-2 h-4 w-4 shrink-0",
                      option.key === selected.key ? "opacity-100" : "opacity-0"
                    )}
                    aria-hidden="true"
                  />
                  {option.dotClass && (
                    <span
                      className={cn("mr-2 h-1.5 w-1.5 shrink-0 rounded-full", option.dotClass)}
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{option.label}</span>
                  <span className="ml-auto shrink-0 tabular-nums text-xs text-gray-500 dark:text-zinc-400">
                    {option.count}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
