import { allianceBadgeUrl, allianceName, characterFactionIconUrl, damageProfileName, factionName, traitName } from "../characters/character-labels";
import { damageProfileIconUrl } from "../characters/damage-profile-icon";
import { traitIconUrl } from "../characters/trait-icon";
import { Rank, rankToString } from "../rank/rank.enum";
import { rankIconUrl } from "../rank/rank-icon";
import { Rarity } from "../rarity/rarity.enum";
import { rarityIconUrl } from "../rarity/rarity-icon";

// What the filters look at, per character.
export interface CharacterAttributes {
  traits: string[];
  // Melee + ranged weapon, active and passive ability, and equipped relic damage profiles (see
  // getCharacterProfile), not just the weapons.
  damageProfiles: string[];
  faction: string;
  alliance: string;
  rarity: Rarity;
  rank: Rank;
}

export interface CharacterFilters {
  traits: string[];
  damageProfiles: string[];
  factions: string[];
  alliances: string[];
  minRarity: Rarity | null;
  minRank: Rank | null;
}

export const EMPTY_FILTERS: CharacterFilters = {
  traits: [],
  damageProfiles: [],
  factions: [],
  alliances: [],
  minRarity: null,
  minRank: null,
};

export function hasActiveFilters(filters: CharacterFilters): boolean {
  return (
    filters.traits.length > 0 ||
    filters.damageProfiles.length > 0 ||
    filters.factions.length > 0 ||
    filters.alliances.length > 0 ||
    filters.minRarity !== null ||
    filters.minRank !== null
  );
}

// Every dropdown that has a selection must match (intersection); within a multi-select dropdown a
// character matches if it has/is any of the selected values (union).
export function matchesFilters(character: CharacterAttributes, filters: CharacterFilters): boolean {
  if (filters.traits.length > 0 && !filters.traits.some((t) => character.traits.includes(t))) return false;
  if (filters.damageProfiles.length > 0 && !filters.damageProfiles.some((p) => character.damageProfiles.includes(p))) return false;
  if (filters.factions.length > 0 && !filters.factions.includes(character.faction)) return false;
  if (filters.alliances.length > 0 && !filters.alliances.includes(character.alliance)) return false;
  if (filters.minRarity !== null && character.rarity < filters.minRarity) return false;
  if (filters.minRank !== null && character.rank < filters.minRank) return false;
  return true;
}

export interface FilterOption {
  value: string;
  label: string;
  iconUrl?: string;
}

export interface FilterOptions {
  traits: FilterOption[];
  damageProfiles: FilterOption[];
  factions: FilterOption[];
  alliances: FilterOption[];
  rarities: FilterOption[];
  ranks: FilterOption[];
}

const byLabel = (a: FilterOption, b: FilterOption) => a.label.localeCompare(b.label);

// Trait ids that apply to (nearly) every character and have no icon/name worth filtering on.
const IGNORED_TRAITS = new Set(["Hero"]);

const RARITY_ORDER = [Rarity.Common, Rarity.Uncommon, Rarity.Rare, Rarity.Epic, Rarity.Legendary, Rarity.Mythic];
const RANK_ORDER = Array.from({ length: Rank.Adamantine3 - Rank.Stone1 + 1 }, (_, i) => (Rank.Stone1 + i) as Rank);

// The traits/profiles/factions/alliances options only list values some owned character actually
// has, so there are no choices that can never match. Rarity and rank are always the full ladder.
export function buildFilterOptions(characters: readonly CharacterAttributes[]): FilterOptions {
  const traits = new Set<string>();
  const damageProfiles = new Set<string>();
  const factions = new Set<string>();
  const alliances = new Set<string>();
  for (const character of characters) {
    for (const trait of character.traits) if (!IGNORED_TRAITS.has(trait)) traits.add(trait);
    for (const profile of character.damageProfiles) damageProfiles.add(profile);
    factions.add(character.faction);
    alliances.add(character.alliance);
  }
  return {
    traits: [...traits].map((id) => ({ value: id, label: traitName(id), iconUrl: traitIconUrl(id) })).sort(byLabel),
    damageProfiles: [...damageProfiles]
      .map((id) => ({ value: id, label: damageProfileName(id), iconUrl: damageProfileIconUrl(id) }))
      .sort(byLabel),
    factions: [...factions].map((id) => ({ value: id, label: factionName(id), iconUrl: characterFactionIconUrl(id) })).sort(byLabel),
    alliances: [...alliances].map((id) => ({ value: id, label: allianceName(id), iconUrl: allianceBadgeUrl(id) })).sort(byLabel),
    rarities: RARITY_ORDER.map((rarity) => ({ value: String(rarity), label: Rarity[rarity], iconUrl: rarityIconUrl(rarity) })),
    ranks: RANK_ORDER.map((rank) => ({ value: String(rank), label: rankToString(rank), iconUrl: rankIconUrl(rank) })),
  };
}
