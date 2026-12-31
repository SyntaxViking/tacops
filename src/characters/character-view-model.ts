import { intToRank } from "../rank/rank.mapper";
import { rankIconUrl } from "../rank/rank-icon";
import { rarityIconUrl } from "../rarity/rarity-icon";
import { starIconUrls } from "../rarity/rarity-stars-icon";
import { ProgressionIndexMapper } from "../progression/progression-index";
import { characterPortraitUrl } from "./character-portraits";
import { getCharacterProfile } from "./character-profile";
import { damageProfileIconUrl } from "./damage-profile-icon";
import { traitIconUrl } from "./trait-icon";
import { characterFactionIconUrl } from "./character-labels";
import { getXpProgress, type XpProgress } from "./xp-levels";
import type { RawUnit } from "../api/types";

export interface CharacterRow {
  id: string;
  name: string;
  power?: number;
  // XP level and total XP as the game reports them; xpProgress is how far through the current
  // level that is (null when the level isn't in the XP table). Absent when the data has no XP.
  xpLevel?: number;
  xp?: number;
  xpProgress?: XpProgress | null;
  portraitUrl: string;
  faction: string;
  factionIconUrl?: string;
  rarityIconUrl: string;
  starIconUrls: string[];
  rankIconUrl: string;
  damageProfileIconUrls: string[];
  traitIconUrls: string[];
}

export type CharacterSortMode = "powerDesc" | "nameAsc" | "factionThenName";

// factionThenName sorts by the raw faction id (character-profile.ts's "faction" field) - the same
// value the table falls back to displaying as text when a faction has no icon, so it's the
// closest thing to a "faction name" the app already surfaces.
export function sortCharacterRows(rows: CharacterRow[], mode: CharacterSortMode): CharacterRow[] {
  const sorted = [...rows];
  switch (mode) {
    case "powerDesc":
      sorted.sort((a, b) => (b.power ?? -Infinity) - (a.power ?? -Infinity));
      break;
    case "nameAsc":
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "factionThenName":
      sorted.sort((a, b) => a.faction.localeCompare(b.faction) || a.name.localeCompare(b.name));
      break;
  }
  return sorted;
}

// Throws for an unrecognized character id (hero.id not in character-data.json, or no portrait
// mapped for it) - callers that treat that as a hard invariant (e.g. coverage-solver.ts iterating
// its own full catalog) rely on this. For live/untrusted data, use getSafeCharacterRow instead.
export function getCharacterRow(hero: RawUnit): CharacterRow {
  const rank = intToRank(hero.rank);
  const rarity = ProgressionIndexMapper.toRarity(hero.progressionIndex);
  const stars = ProgressionIndexMapper.toStars(hero.progressionIndex);
  const profile = getCharacterProfile(hero.id, hero.extraDamageProfiles);

  return {
    id: hero.id,
    name: profile.name,
    power: hero.power,
    xpLevel: hero.xpLevel,
    xp: hero.xp,
    xpProgress: hero.xpLevel !== undefined && hero.xp !== undefined ? getXpProgress(hero.xpLevel, hero.xp) : undefined,
    portraitUrl: characterPortraitUrl(hero.id),
    faction: profile.faction,
    factionIconUrl: characterFactionIconUrl(profile.faction),
    rarityIconUrl: rarityIconUrl(rarity),
    starIconUrls: starIconUrls(stars),
    rankIconUrl: rankIconUrl(rank),
    damageProfileIconUrls: profile.damageProfiles.map((profileId) => damageProfileIconUrl(profileId)),
    traitIconUrls: profile.traits
      .filter((trait) => trait !== "Hero")
      .map((trait) => traitIconUrl(trait))
      .filter((url): url is string => url !== undefined),
  };
}

// Returns null (rather than throwing) for a character id the bundled data doesn't know about -
// e.g. a character added to the game since this build's data was last extracted - so one
// unrecognized unit can't take down the whole view it's rendered in. logTag identifies the
// caller in the console.error, e.g. "characters", "pvp", "guild-war".
export function getSafeCharacterRow(hero: RawUnit, logTag: string): CharacterRow | null {
  try {
    return getCharacterRow(hero);
  } catch (error) {
    console.error(`[${logTag}] getCharacterRow failed for ${hero.id}`, error);
    return null;
  }
}
