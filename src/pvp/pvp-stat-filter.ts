import type { PvpUnitSlot } from "./pvp-view-model";

export interface ParsedFilterInput {
  // The positive integer entered, or null when the field is empty OR invalid (an invalid entry
  // just means "no limit" - the warning tells the user why it isn't applying).
  value: number | null;
  warning: string | null;
}

// Max armor is two separate limits: Big Target characters are much tankier than the rest, so one
// shared cap would either let every other character through or hide every Big Target.
export interface PvpStatFilter {
  minHealth: number | null;
  maxArmorBigTarget: number | null;
  maxArmorOther: number | null;
}

const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;

export function parseFilterInput(text: string): ParsedFilterInput {
  const trimmed = text.trim();
  if (trimmed === "") return { value: null, warning: null };
  if (!PLAIN_NUMBER.test(trimmed)) return { value: null, warning: "Must be a positive whole number" };
  const number = Number(trimmed);
  if (number <= 0) return { value: null, warning: "Must be greater than 0" };
  if (!Number.isInteger(number)) return { value: null, warning: "Must be a whole number" };
  return { value: number, warning: null };
}

// Whether a unit passes the filter: at least `minHealth` health and at most the max armor for its
// kind (a null limit is no limit: min health 0, max armor infinity). A character with no computed
// stat breakdown can't be judged and is never filtered out. A Machine of War has no health or
// armor to compare, so it fails whenever ANY limit is active - it can't satisfy a stat requirement
// it has no stats for - and passes when none are.
export function unitMeetsStatFilter(unit: PvpUnitSlot, filter: PvpStatFilter): boolean {
  if (unit.kind === "mow") return !isStatFilterActive(filter);
  if (!unit.details) return true;
  if (filter.minHealth !== null && unit.details.health < filter.minHealth) return false;
  const maxArmor = unit.details.isBigTarget ? filter.maxArmorBigTarget : filter.maxArmorOther;
  if (maxArmor !== null && unit.details.armor > maxArmor) return false;
  return true;
}

export function isStatFilterActive(filter: PvpStatFilter): boolean {
  return filter.minHealth !== null || filter.maxArmorBigTarget !== null || filter.maxArmorOther !== null;
}
