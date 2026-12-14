import { memo } from "react";
import { EMPTY_FILTERS, hasActiveFilters, type CharacterFilters, type FilterOptions } from "../guild-war/offense-teams-filters";
import { IconDropdown } from "./IconDropdown";

interface OffenseTeamFiltersProps {
  options: FilterOptions;
  filters: CharacterFilters;
  onChange: (filters: CharacterFilters) => void;
  shown: number;
  total: number;
}

const numberOrNull = (selected: string[]): number | null => (selected.length === 0 ? null : Number(selected[0]));

// Filter bar for the editor's characters flow. Rarity and rank are "at least this" single selects
// (their buttons say e.g. "Min rarity: Legendary+"); the rest are multi-selects.
export const OffenseTeamFilters = memo(function OffenseTeamFilters({ options, filters, onChange, shown, total }: OffenseTeamFiltersProps) {
  const active = hasActiveFilters(filters);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <IconDropdown label="Traits" multiple options={options.traits} selected={filters.traits} onChange={(traits) => onChange({ ...filters, traits })} />
        <IconDropdown
          label="Damage"
          multiple
          options={options.damageProfiles}
          selected={filters.damageProfiles}
          onChange={(damageProfiles) => onChange({ ...filters, damageProfiles })}
        />
        <IconDropdown label="Faction" multiple options={options.factions} selected={filters.factions} onChange={(factions) => onChange({ ...filters, factions })} />
        <IconDropdown label="Alliance" multiple options={options.alliances} selected={filters.alliances} onChange={(alliances) => onChange({ ...filters, alliances })} />
        <IconDropdown
          label="Min rarity"
          multiple={false}
          options={options.rarities}
          selected={filters.minRarity === null ? [] : [String(filters.minRarity)]}
          onChange={(selected) => onChange({ ...filters, minRarity: numberOrNull(selected) })}
        />
        <IconDropdown
          label="Min rank"
          multiple={false}
          options={options.ranks}
          selected={filters.minRank === null ? [] : [String(filters.minRank)]}
          onChange={(selected) => onChange({ ...filters, minRank: numberOrNull(selected) })}
        />
        <button
          type="button"
          disabled={!active}
          onClick={() => onChange(EMPTY_FILTERS)}
          className="rounded border border-black/20 px-2 py-1 text-sm font-semibold tracking-wide uppercase outline-none transition-colors hover:bg-neutral-100 disabled:cursor-default disabled:opacity-50 dark:border-white/20 dark:hover:bg-neutral-800"
        >
          Reset filters
        </button>
      </div>
      {active && (
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Showing {shown} of {total} characters
        </p>
      )}
    </div>
  );
});
