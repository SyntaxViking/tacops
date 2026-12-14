/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import abilityData from "../assets/ability-data.json";
import characterData from "../assets/character-data.json";
import { ALLIANCE_NAMES, DAMAGE_PROFILE_NAMES, FACTION_NAMES, TRAIT_NAMES, allianceBadgeUrl, characterFactionIconUrl } from "../characters/character-labels";
import { getCharacterProfile } from "../characters/character-profile";
import { traitIconUrl } from "../characters/trait-icon";
import { Rank } from "../rank/rank.enum";
import { Rarity } from "../rarity/rarity.enum";
import {
  EMPTY_FILTERS,
  buildFilterOptions,
  hasActiveFilters,
  matchesFilters,
  type CharacterAttributes,
  type CharacterFilters,
} from "./offense-teams-filters";

function character(overrides: Partial<CharacterAttributes> = {}): CharacterAttributes {
  return {
    traits: ["Hero", "TeleportStrike"],
    damageProfiles: ["Power", "Bolter"],
    faction: "DarkAngels",
    alliance: "Imperial",
    rarity: Rarity.Legendary,
    rank: Rank.Silver1,
    ...overrides,
  };
}

const filters = (overrides: Partial<CharacterFilters>): CharacterFilters => ({ ...EMPTY_FILTERS, ...overrides });

describe("matchesFilters", () => {
  it("matches everything when no filter is set", () => {
    expect(matchesFilters(character(), EMPTY_FILTERS)).toBe(true);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it("matches any selected value within one dropdown (union)", () => {
    expect(matchesFilters(character(), filters({ traits: ["Psyker", "TeleportStrike"] }))).toBe(true);
    expect(matchesFilters(character(), filters({ traits: ["Psyker", "Flying"] }))).toBe(false);
    expect(matchesFilters(character(), filters({ damageProfiles: ["Toxic", "Bolter"] }))).toBe(true);
    expect(matchesFilters(character(), filters({ factions: ["Ultramarines", "DarkAngels"] }))).toBe(true);
    expect(matchesFilters(character(), filters({ factions: ["Ultramarines", "Orks"] }))).toBe(false);
    expect(matchesFilters(character(), filters({ alliances: ["Chaos", "Imperial"] }))).toBe(true);
    expect(matchesFilters(character(), filters({ alliances: ["Chaos", "Xenos"] }))).toBe(false);
  });

  it("requires every dropdown that has a selection to match (intersection)", () => {
    const f = filters({ traits: ["TeleportStrike"], factions: ["DarkAngels"], alliances: ["Imperial"] });
    expect(matchesFilters(character(), f)).toBe(true);
    expect(matchesFilters(character({ faction: "Ultramarines" }), f)).toBe(false);
    expect(matchesFilters(character({ traits: ["Hero"] }), f)).toBe(false);
  });

  it("treats min rarity and min rank as inclusive lower bounds", () => {
    expect(matchesFilters(character({ rarity: Rarity.Legendary }), filters({ minRarity: Rarity.Legendary }))).toBe(true);
    expect(matchesFilters(character({ rarity: Rarity.Mythic }), filters({ minRarity: Rarity.Legendary }))).toBe(true);
    expect(matchesFilters(character({ rarity: Rarity.Epic }), filters({ minRarity: Rarity.Legendary }))).toBe(false);
    expect(matchesFilters(character({ rank: Rank.Silver1 }), filters({ minRank: Rank.Silver1 }))).toBe(true);
    expect(matchesFilters(character({ rank: Rank.Bronze3 }), filters({ minRank: Rank.Silver1 }))).toBe(false);
    expect(matchesFilters(character({ rank: Rank.Gold2 }), filters({ minRank: Rank.Silver1 }))).toBe(true);
  });

  it("a rank of Stone I passes a min of Stone I, and min rarity Common matches everything", () => {
    expect(matchesFilters(character({ rank: Rank.Stone1, rarity: Rarity.Common }), filters({ minRank: Rank.Stone1, minRarity: Rarity.Common }))).toBe(true);
  });
});

describe("hasActiveFilters", () => {
  it("is true for any single selection, including a min of 0 (Common)", () => {
    expect(hasActiveFilters(filters({ traits: ["Psyker"] }))).toBe(true);
    expect(hasActiveFilters(filters({ minRarity: Rarity.Common }))).toBe(true);
    expect(hasActiveFilters(filters({ minRank: Rank.Stone1 }))).toBe(true);
  });
});

describe("buildFilterOptions", () => {
  const options = buildFilterOptions([
    character({ traits: ["Hero", "TeleportStrike", "Psyker"], faction: "DarkAngels", alliance: "Imperial", damageProfiles: ["Power"] }),
    character({ traits: ["Hero"], faction: "Orks", alliance: "Xenos", damageProfiles: ["Eviscerate", "Power"] }),
  ]);

  it("lists only values some owned character has, without the Hero trait", () => {
    expect(options.traits.map((o) => o.value).sort()).toEqual(["Psyker", "TeleportStrike"]);
    expect(options.damageProfiles.map((o) => o.value).sort()).toEqual(["Eviscerate", "Power"]);
    expect(options.factions.map((o) => o.value).sort()).toEqual(["DarkAngels", "Orks"]);
    expect(options.alliances.map((o) => o.value).sort()).toEqual(["Imperial", "Xenos"]);
  });

  it("uses display names and sorts by them", () => {
    expect(options.traits.map((o) => o.label)).toEqual(["Deep Strike", "Psyker"]);
    expect(options.damageProfiles.map((o) => o.label)).toEqual(["Eviscerating", "Power"]);
    expect(options.factions.map((o) => o.label)).toEqual(["Dark Angels", "Orks"]);
  });

  it("gives every option an icon", () => {
    for (const list of Object.values(options)) {
      for (const option of list) expect(option.iconUrl, option.label).toBeTruthy();
    }
  });

  it("always offers the full rarity and rank ladders, lowest first", () => {
    expect(options.rarities.map((o) => o.label)).toEqual(["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"]);
    expect(options.ranks).toHaveLength(21);
    expect(options.ranks[0].label).toBe("Stone I");
    expect(options.ranks[options.ranks.length - 1].label).toBe("Adamantine III");
  });
});

// Guards against a data refresh adding an id that the filter dropdowns can't label or draw.
describe("bundled data coverage", () => {
  const damageIconFiles = new Set(Object.keys(import.meta.glob("../assets/pierce/*.png")).map((path) => path.split("/").pop()));
  const characters = characterData as { id: string; traits: string[]; faction: string; alliance: string }[];
  const profilesById = new Map(characters.map((c) => [c.id, getCharacterProfile(c.id)]));

  it("has a name and icon for every trait (except Hero)", () => {
    for (const trait of new Set(characters.flatMap((c) => c.traits))) {
      if (trait === "Hero") continue;
      expect(TRAIT_NAMES[trait], `trait name ${trait}`).toBeTruthy();
      expect(traitIconUrl(trait), `trait icon ${trait}`).toBeTruthy();
    }
  });

  it("has a name and icon file for every damage profile, abilities included", () => {
    const profiles = new Set([...profilesById.values()].flatMap((p) => p.damageProfiles));
    expect(profiles.size).toBeGreaterThan(0);
    for (const profile of profiles) {
      expect(DAMAGE_PROFILE_NAMES[profile], `damage name ${profile}`).toBeTruthy();
      expect(damageIconFiles.has(`ui_icon_damage_profile2_${profile}.png`), `damage icon ${profile}`).toBe(true);
    }
  });

  it("has a name and icon for every faction and alliance", () => {
    for (const faction of new Set(characters.map((c) => c.faction))) {
      expect(FACTION_NAMES[faction], `faction name ${faction}`).toBeTruthy();
      expect(characterFactionIconUrl(faction), `faction icon ${faction}`).toBeTruthy();
    }
    for (const alliance of new Set(characters.map((c) => c.alliance))) {
      expect(ALLIANCE_NAMES[alliance], `alliance name ${alliance}`).toBeTruthy();
      expect(allianceBadgeUrl(alliance), `alliance icon ${alliance}`).toBeTruthy();
    }
  });

  it("includes damage profiles that only an ability grants, not just the weapons", () => {
    const abilities = new Map((abilityData as { id: string; constants?: Record<string, string> }[]).map((a) => [a.id, a]));
    const data = characterData as { id: string; meleeAttack: { pierce: string }; rangedAttack?: { pierce: string }; activeAbilityId: string; passiveAbilityIds: string }[];
    let found = 0;
    for (const c of data) {
      const weapons = new Set([c.meleeAttack.pierce, c.rangedAttack?.pierce]);
      for (const abilityId of [c.activeAbilityId, c.passiveAbilityIds]) {
        for (const key of ["damageProfile", "damageProfile_2", "damageProfile_3"]) {
          const profile = abilities.get(abilityId)?.constants?.[key];
          if (profile && !weapons.has(profile)) {
            expect(profilesById.get(c.id)?.damageProfiles, `${c.id} ${profile}`).toContain(profile);
            found++;
          }
        }
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});
