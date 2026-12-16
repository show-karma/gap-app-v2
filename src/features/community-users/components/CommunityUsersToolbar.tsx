import { Search } from "lucide-react";
import pluralize from "pluralize";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useCommunityUsersFilters } from "../hooks/use-community-users-filters";
import { ROLE_LABELS, SORT_LABELS, signInOptionLabel } from "../labels";
import { COMMUNITY_USER_ROLES, COMMUNITY_USER_SORTS, type SignInOption } from "../types";

const ANY = "any";
const SEARCH_MAX_LENGTH = 120;

interface CommunityUsersToolbarProps {
  filters: ReturnType<typeof useCommunityUsersFilters>;
  signInOptions: SignInOption[];
  total: number;
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-full sm:w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CommunityUsersToolbar({
  filters,
  signInOptions,
  total,
}: CommunityUsersToolbarProps) {
  const { search, role, signIn, sort } = filters;
  // A filter from a shared link stays visible before its options arrive.
  const signInValues =
    signIn && !signInOptions.some(({ value }) => value === signIn)
      ? [...signInOptions, { value: signIn, count: 0 }]
      : signInOptions;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative w-full sm:w-80">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          aria-label="Search users"
          placeholder="Name, email or wallet address"
          className="pl-9"
          maxLength={SEARCH_MAX_LENGTH}
          value={search}
          onChange={(event) => filters.setSearch(event.target.value)}
        />
      </div>
      <FilterSelect
        label="Filter by role"
        value={role ?? ANY}
        onChange={(value) =>
          filters.setRole(COMMUNITY_USER_ROLES.find((option) => option === value) ?? null)
        }
        options={[
          { value: ANY, label: "All roles" },
          ...COMMUNITY_USER_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
        ]}
      />
      <FilterSelect
        label="Filter by sign-in"
        value={signIn || ANY}
        onChange={(value) => filters.setSignIn(value === ANY ? null : value)}
        options={[
          { value: ANY, label: "Any sign-in" },
          ...signInValues.map(({ value, count }) => ({
            value,
            label: `${signInOptionLabel(value)} (${count})`,
          })),
        ]}
      />
      <FilterSelect
        label="Sort users"
        value={sort}
        onChange={(value) =>
          filters.setSort(COMMUNITY_USER_SORTS.find((option) => option === value) ?? "name")
        }
        options={COMMUNITY_USER_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }))}
      />
      {total > 0 ? (
        <output className="block text-sm text-muted-foreground sm:ml-auto">
          {pluralize("user", total, true)}
        </output>
      ) : null}
    </div>
  );
}
