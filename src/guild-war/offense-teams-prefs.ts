import type { TeamSortMode, UnitSortMode } from "./offense-teams";

// Per-viewer sort conveniences, kept in this browser's localStorage (best-effort: storage may be
// unavailable). The teams themselves are saved to the account - see offense-teams.ts.
const TEAM_SORT_STORAGE_KEY = "tacops.offenseTeamSort";
const UNIT_SORT_STORAGE_KEY = "tacops.offenseUnitSort";

function loadSortMode<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return allowed.find((mode) => mode === stored) ?? fallback;
  } catch {
    return fallback;
  }
}

function storeSortMode(key: string, mode: string): void {
  try {
    localStorage.setItem(key, mode);
  } catch {
    // A per-viewer convenience only.
  }
}

export const TEAM_SORT_MODES: readonly TeamSortMode[] = ["power", "name"];
export const UNIT_SORT_MODES: readonly UnitSortMode[] = ["power", "name"];

export function loadTeamSortMode(): TeamSortMode {
  return loadSortMode(TEAM_SORT_STORAGE_KEY, TEAM_SORT_MODES, "power");
}
export function storeTeamSortMode(mode: TeamSortMode): void {
  storeSortMode(TEAM_SORT_STORAGE_KEY, mode);
}
export function loadUnitSortMode(): UnitSortMode {
  return loadSortMode(UNIT_SORT_STORAGE_KEY, UNIT_SORT_MODES, "power");
}
export function storeUnitSortMode(mode: UnitSortMode): void {
  storeSortMode(UNIT_SORT_STORAGE_KEY, mode);
}
