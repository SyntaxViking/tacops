import { getCharacterProfile } from "../characters/character-profile";
import { getSafeCharacterRow } from "../characters/character-view-model";
import { getSafeMowRow } from "../mow/mow-view-model";
import { ProgressionIndexMapper } from "../progression/progression-index";
import { intToRank } from "../rank/rank.mapper";
import { rarityRingShadow } from "../rarity/rarity-halo";
import type { RawUnit } from "../api/types";
import type { UnitKind, UnitSortInfo } from "./offense-teams";
import type { CharacterAttributes } from "./offense-teams-filters";

export interface OffenseUnit {
  kind: UnitKind;
  id: string;
  name: string;
  power?: number;
  portraitUrl: string;
  // CSS box-shadow ring in the unit's rarity color.
  haloShadow: string;
  // Characters only: what the editor's filters look at.
  attributes?: CharacterAttributes;
}

export interface OffenseUnitCatalog {
  characters: OffenseUnit[];
  mows: OffenseUnit[];
  // Keyed by `${kind}:${id}` - a character and a MoW could in principle share an id.
  byKey: Map<string, OffenseUnit>;
  // id -> power, for teamTotalPower (unowned units simply aren't in it).
  powerById: Map<string, number>;
  // id -> name/power, for sortUnitIds.
  sortInfoById: Map<string, UnitSortInfo>;
}

export function unitKey(kind: UnitKind, id: string): string {
  return `${kind}:${id}`;
}

function rarityHalo(progressionIndex: number | undefined): string {
  return rarityRingShadow(ProgressionIndexMapper.toRarity(progressionIndex));
}

function characterAttributes(hero: RawUnit): CharacterAttributes {
  // Includes the active/passive ability and equipped relic damage profiles, not just the weapons.
  const profile = getCharacterProfile(hero.id, hero.extraDamageProfiles);
  return {
    traits: profile.traits,
    damageProfiles: profile.damageProfiles,
    faction: profile.faction,
    alliance: profile.alliance,
    rarity: ProgressionIndexMapper.toRarity(hero.progressionIndex),
    rank: intToRank(hero.rank),
  };
}

// Every unit the player owns, as tile data. A unit the bundled data doesn't recognize is skipped
// (getSafe* logs it) rather than breaking the whole builder.
export function buildOffenseUnitCatalog(heroes: RawUnit[], machinesOfWar: RawUnit[]): OffenseUnitCatalog {
  const characters: OffenseUnit[] = [];
  for (const hero of heroes) {
    const row = getSafeCharacterRow(hero, "offense-teams");
    if (!row) continue;
    characters.push({
      kind: "character",
      id: row.id,
      name: row.name,
      power: row.power,
      portraitUrl: row.portraitUrl,
      haloShadow: rarityHalo(hero.progressionIndex),
      attributes: characterAttributes(hero),
    });
  }

  const mows: OffenseUnit[] = [];
  for (const mow of machinesOfWar) {
    const row = getSafeMowRow(mow, "offense-teams");
    if (!row) continue;
    const progressionIndex = mow.progressionIndex ?? (typeof mow.starLevel === "number" ? mow.starLevel : undefined);
    mows.push({
      kind: "mow",
      id: row.id,
      name: row.name,
      power: row.power,
      portraitUrl: row.portraitUrl,
      haloShadow: rarityHalo(progressionIndex),
    });
  }

  const byKey = new Map<string, OffenseUnit>();
  const powerById = new Map<string, number>();
  const sortInfoById = new Map<string, UnitSortInfo>();
  for (const unit of [...characters, ...mows]) {
    byKey.set(unitKey(unit.kind, unit.id), unit);
    if (unit.power !== undefined) powerById.set(unit.id, unit.power);
    sortInfoById.set(unit.id, { name: unit.name, power: unit.power });
  }
  return { characters, mows, byKey, powerById, sortInfoById };
}
