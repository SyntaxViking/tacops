import { calculateBundledCharacterStats } from "../characters/character-power";
import { getCharacterAttacks, getCharacterProfile } from "../characters/character-profile";
import { damageProfileIconUrl } from "../characters/damage-profile-icon";
import { traitIconUrl } from "../characters/trait-icon";
import { getPowerItemInfo } from "./pvp-equipment";
import type { PvpEquipmentSlot } from "./pvp-view-model";
import type { RawPvpItemInstance, RawPvpUnit } from "../api/types";

export interface PvpItemStatLine {
  label: string;
  // Already formatted: "20%" for a chance, "+22" for a flat value.
  value: string;
}

export interface PvpEquipmentDetail extends PvpEquipmentSlot {
  maxLevel: number;
  isRelic: boolean;
  stats: PvpItemStatLine[];
}

export interface PvpAttackDetail {
  damageType: string;
  iconUrl: string;
  hits: number;
  // Melee attacks have no range.
  range: number | null;
}

export interface PvpTraitIcon {
  trait: string;
  iconUrl: string;
}

export interface PvpCharacterDetails {
  health: number;
  damage: number;
  armor: number;
  // Each null when the build has none of it (most characters have no block, for instance), so the
  // modal can leave those rows out instead of showing zeros.
  crit: { chance: number; damage: number } | null;
  block: { chance: number; damage: number } | null;
  melee: PvpAttackDetail;
  ranged: PvpAttackDetail | null;
  traits: PvpTraitIcon[];
  // Whether the character has the Big Target trait (the Arena tab's max armor filter has a
  // separate limit for them) - read from the trait list directly, not traits above, which only
  // holds the traits that have an icon.
  isBigTarget: boolean;
  equipment: (PvpEquipmentDetail | null)[];
}

// Display order of an item level's stats; `percent` ones are chances, the rest flat values.
const ITEM_STATS: { key: string; label: string; percent: boolean }[] = [
  { key: "hp", label: "Health", percent: false },
  { key: "dmg", label: "Damage", percent: false },
  { key: "fixedArmor", label: "Armor", percent: false },
  { key: "critChance", label: "Crit chance", percent: true },
  { key: "critDmg", label: "Crit damage", percent: false },
  { key: "blockChance", label: "Block chance", percent: true },
  { key: "blockDmg", label: "Block damage", percent: false },
  { key: "critChanceBonus", label: "Crit chance bonus", percent: true },
  { key: "critDmgBonus", label: "Crit damage bonus", percent: false },
  { key: "blockChanceBonus", label: "Block chance bonus", percent: true },
  { key: "blockDmgBonus", label: "Block damage bonus", percent: false },
];

export function getPvpEquipmentDetail(slot: PvpEquipmentSlot): PvpEquipmentDetail {
  const info = getPowerItemInfo(slot.itemId);
  // A level past the bundled table just yields no stat lines rather than failing the whole modal.
  const levelStats = info.levels[slot.level - 1]?.stats ?? {};
  const stats: PvpItemStatLine[] = [];
  for (const { key, label, percent } of ITEM_STATS) {
    const value = levelStats[key];
    if (!value) continue;
    stats.push({ label, value: percent ? `${value}%` : `+${value}` });
  }
  return { ...slot, maxLevel: info.levels.length, isRelic: info.isRelic === true, stats };
}

function attackDetail(attack: { pierce: string; hitCount: number; range?: number }): PvpAttackDetail {
  return {
    damageType: attack.pierce,
    iconUrl: damageProfileIconUrl(attack.pierce),
    hits: attack.hitCount,
    range: attack.range ?? null,
  };
}

function nonZeroPair(chance: number, damage: number): { chance: number; damage: number } | null {
  return chance > 0 || damage > 0 ? { chance, damage } : null;
}

// Returns null (rather than throwing) when anything the stat calculation needs is missing from the
// bundled data - same reasoning as getPvpCharacterSlot: one unrecognized unit or item shouldn't
// take down the Arena tab, it just can't open its modal.
export function getPvpCharacterDetails(
  characterId: string,
  unit: RawPvpUnit,
  itemsById: Record<string, RawPvpItemInstance>,
  equipment: (PvpEquipmentSlot | null)[],
): PvpCharacterDetails | null {
  try {
    const stats = calculateBundledCharacterStats(characterId, unit, itemsById);
    const attacks = getCharacterAttacks(characterId);
    const traits: PvpTraitIcon[] = [];
    const traitNames = getCharacterProfile(characterId).traits;
    for (const trait of traitNames) {
      const iconUrl = traitIconUrl(trait);
      if (iconUrl) traits.push({ trait, iconUrl });
    }
    return {
      health: stats.health,
      damage: stats.damage,
      armor: stats.armor,
      crit: nonZeroPair(stats.critChance, stats.critDamage),
      block: nonZeroPair(stats.blockChance, stats.blockDamage),
      melee: attackDetail(attacks.melee),
      ranged: attacks.ranged ? attackDetail(attacks.ranged) : null,
      traits,
      isBigTarget: traitNames.includes("BigTarget"),
      equipment: equipment.map((slot) => (slot ? getPvpEquipmentDetail(slot) : null)),
    };
  } catch (error) {
    console.error(`[pvp] getPvpCharacterDetails failed for ${characterId}`, error);
    return null;
  }
}
