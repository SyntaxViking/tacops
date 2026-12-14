// A Guild War offense team: four arrays of unit ids -
// [core characters, flex characters, core machines of war, flex machines of war].
export type OffenseTeam = [string[], string[], string[], string[]];

export interface SavedOffenseTeam {
  name: string;
  team: OffenseTeam;
}

export type UnitKind = "character" | "mow";
export type TeamSlot = "core" | "flex";
export type UnitSortMode = "power" | "name";
export type TeamSortMode = "power" | "name";

export const MAX_OFFENSE_TEAMS = 20;
export const MAX_TEAM_NAME_LENGTH = 20;

// Soft limits: the editor lets the user exceed them (so dragging around never silently refuses),
// but a team over any of them can't be saved.
export const OFFENSE_TEAM_LIMITS = {
  coreCharacters: 5,
  coreMows: 1,
  totalCharacters: 10,
  totalMows: 5,
} as const;

const CORE_CHARACTERS = 0;
const FLEX_CHARACTERS = 1;
const CORE_MOWS = 2;
const FLEX_MOWS = 3;

function indexFor(kind: UnitKind, slot: TeamSlot): number {
  if (kind === "character") return slot === "core" ? CORE_CHARACTERS : FLEX_CHARACTERS;
  return slot === "core" ? CORE_MOWS : FLEX_MOWS;
}

export function emptyTeam(): OffenseTeam {
  return [[], [], [], []];
}

export function cloneTeam(team: OffenseTeam): OffenseTeam {
  return [[...team[0]], [...team[1]], [...team[2]], [...team[3]]];
}

export function teamUnitCount(team: OffenseTeam): number {
  return team[0].length + team[1].length + team[2].length + team[3].length;
}

export function teamContains(team: OffenseTeam, kind: UnitKind, id: string): boolean {
  return team[indexFor(kind, "core")].includes(id) || team[indexFor(kind, "flex")].includes(id);
}

// Adds the unit to the core slot. A unit already anywhere in the team (core or flex) is left where
// it is.
export function addUnit(team: OffenseTeam, kind: UnitKind, id: string): OffenseTeam {
  if (teamContains(team, kind, id)) return team;
  const next = cloneTeam(team);
  next[indexFor(kind, "core")].push(id);
  return next;
}

// Moves a unit already in the team to the other slot, or removes it from the team entirely.
export function moveUnit(team: OffenseTeam, kind: UnitKind, id: string, target: TeamSlot | "remove"): OffenseTeam {
  if (!teamContains(team, kind, id)) return team;
  const next = cloneTeam(team);
  for (const slot of ["core", "flex"] as const) {
    const list = next[indexFor(kind, slot)];
    const at = list.indexOf(id);
    if (at >= 0) list.splice(at, 1);
  }
  if (target !== "remove") next[indexFor(kind, target)].push(id);
  return next;
}

// One message per exceeded limit (empty = within every limit). Counts are shown against the
// maximum so the user can see how far over they are.
export function teamLimitViolations(name: string, team: OffenseTeam): string[] {
  const violations: string[] = [];
  const check = (label: string, count: number, max: number) => {
    if (count > max) violations.push(`${label}: ${count} (max ${max})`);
  };
  const [coreCharacters, flexCharacters, coreMows, flexMows] = team;
  check("Core characters", coreCharacters.length, OFFENSE_TEAM_LIMITS.coreCharacters);
  check("Core machines of war", coreMows.length, OFFENSE_TEAM_LIMITS.coreMows);
  check("Core + flex characters", coreCharacters.length + flexCharacters.length, OFFENSE_TEAM_LIMITS.totalCharacters);
  check("Core + flex machines of war", coreMows.length + flexMows.length, OFFENSE_TEAM_LIMITS.totalMows);
  check("Team name length", name.length, MAX_TEAM_NAME_LENGTH);
  return violations;
}

export function isTeamSavable(name: string, team: OffenseTeam): boolean {
  return teamUnitCount(team) > 0 && teamLimitViolations(name, team).length === 0;
}

// How many saved teams contain each unit, for the count badge in the editor. excludeIndex skips
// the team currently being edited so its own saved copy isn't counted next to the draft.
export function countTeamsPerUnit(teams: SavedOffenseTeam[], excludeIndex?: number): Map<string, number> {
  const counts = new Map<string, number>();
  teams.forEach((saved, index) => {
    if (index === excludeIndex) return;
    for (const id of new Set(saved.team.flat())) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  });
  return counts;
}

// Unowned or unknown units (no power) count as 0.
export function teamTotalPower(team: OffenseTeam, powerById: ReadonlyMap<string, number>): number {
  return team.flat().reduce((sum, id) => sum + (powerById.get(id) ?? 0), 0);
}

// One shared collator: a bare String.prototype.localeCompare builds a new one per call, which is
// slow in WebKit once a list has more than a handful of entries.
const COLLATOR = new Intl.Collator();

export const UNNAMED_TEAM_LABEL = "Unnamed team";

export function displayTeamName(name: string): string {
  return name.trim() === "" ? UNNAMED_TEAM_LABEL : name;
}

// Returns the teams paired with their original index (the tab needs it to edit/delete the right
// stored entry after sorting). "power" is total power descending, "name" is case-insensitive
// ascending with unnamed teams last; ties fall back to the other key, then the stored order.
export function sortTeams(
  teams: SavedOffenseTeam[],
  mode: TeamSortMode,
  powerById: ReadonlyMap<string, number>,
): { saved: SavedOffenseTeam; index: number }[] {
  const entries = teams.map((saved, index) => ({
    saved,
    index,
    power: teamTotalPower(saved.team, powerById),
    name: saved.name.trim().toLowerCase(),
  }));
  const byName = (a: (typeof entries)[number], b: (typeof entries)[number]) => {
    if (a.name === "" && b.name !== "") return 1;
    if (b.name === "" && a.name !== "") return -1;
    return COLLATOR.compare(a.name, b.name);
  };
  entries.sort((a, b) =>
    mode === "power" ? b.power - a.power || byName(a, b) || a.index - b.index : byName(a, b) || b.power - a.power || a.index - b.index,
  );
  return entries.map(({ saved, index }) => ({ saved, index }));
}

// A team can't be sent in once any of its core characters or core machines of war has already been
// used this war (see GuildWarData.exhaustedUnitIds). Flex units don't count: they're optional
// swaps, so a used one just means choosing a different flex unit.
export function isTeamAvailable(team: OffenseTeam, exhausted: ReadonlySet<string>): boolean {
  return !team[0].some((id) => exhausted.has(id)) && !team[2].some((id) => exhausted.has(id));
}

export interface AttackTeamEntry {
  saved: SavedOffenseTeam;
  index: number;
  available: boolean;
}

// The teams in the chosen sort order, with the unavailable ones moved after every available one.
// Each group keeps the chosen sort order among itself.
export function orderTeamsForAttack(
  teams: SavedOffenseTeam[],
  mode: TeamSortMode,
  powerById: ReadonlyMap<string, number>,
  exhausted: ReadonlySet<string>,
): AttackTeamEntry[] {
  const sorted = sortTeams(teams, mode, powerById).map((entry) => ({ ...entry, available: isTeamAvailable(entry.saved.team, exhausted) }));
  return [...sorted.filter((entry) => entry.available), ...sorted.filter((entry) => !entry.available)];
}

export interface UnitSortInfo {
  name: string;
  power?: number;
}

// "power" is power descending (units without power last), "name" is short name ascending. Ids
// the lookup doesn't know sort last by id.
export function sortUnitIds(
  ids: readonly string[],
  mode: UnitSortMode,
  lookup: ReadonlyMap<string, UnitSortInfo>,
): string[] {
  const nameOf = (id: string) => lookup.get(id)?.name ?? id;
  const powerOf = (id: string) => lookup.get(id)?.power ?? -Infinity;
  return [...ids].sort((a, b) => {
    const known = Number(lookup.has(b)) - Number(lookup.has(a));
    if (known !== 0) return known;
    if (mode === "power") {
      const byPower = powerOf(b) - powerOf(a);
      if (byPower !== 0 && !Number.isNaN(byPower)) return byPower;
    }
    return COLLATOR.compare(nameOf(a), nameOf(b));
  });
}

// The position of each id in sortUnitIds's order. Lets a list stay rendered in a fixed order and be
// sorted visually with CSS `order`, so changing the sort mode doesn't move any DOM nodes.
export function unitOrderById(
  ids: readonly string[],
  mode: UnitSortMode,
  lookup: ReadonlyMap<string, UnitSortInfo>,
): Map<string, number> {
  return new Map(sortUnitIds(ids, mode, lookup).map((id, rank) => [id, rank]));
}

// ---- Sanitizing ----
// Teams live server-side (D1, user_preferences.offense_teams - see worker/user-preferences.ts), so
// they follow the account across devices. This module is imported by the Worker too, so it must
// stay free of browser APIs; the per-viewer sort preferences are in offense-teams-prefs.ts.


function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

// Generous sanity bounds so garbage (or a hostile request to the Worker) can't make a row huge.
const MAX_ID_LENGTH = 64;
const MAX_UNITS_PER_TEAM = 40;

// Sanitizes whatever it's given - used on the Worker for both reads and writes, and on imported
// files: drops malformed entries instead of failing the whole list, de-duplicates ids within a
// team, trims names to MAX_TEAM_NAME_LENGTH and caps the list at MAX_OFFENSE_TEAMS.
export function parseOffenseTeams(raw: unknown): SavedOffenseTeam[] {
  if (!Array.isArray(raw)) return [];
  const teams: SavedOffenseTeam[] = [];
  for (const entry of raw) {
    if (teams.length >= MAX_OFFENSE_TEAMS) break;
    if (typeof entry !== "object" || entry === null) continue;
    const { name, team } = entry as { name?: unknown; team?: unknown };
    if (!Array.isArray(team) || team.length !== 4 || !team.every(isStringArray)) continue;
    if (team.some((ids) => ids.some((id) => id.length === 0 || id.length > MAX_ID_LENGTH))) continue;
    const seen = new Set<string>();
    const clean = team.map((ids) => ids.filter((id) => !seen.has(id) && seen.add(id))) as OffenseTeam;
    if (teamUnitCount(clean) > MAX_UNITS_PER_TEAM) continue;
    teams.push({ name: typeof name === "string" ? name.slice(0, MAX_TEAM_NAME_LENGTH) : "", team: clean });
  }
  return teams;
}

// ---- Export / import (one JSON file holding every team) ----

export const TEAMS_EXPORT_FORMAT = "tacops-offense-teams";
export const TEAMS_EXPORT_VERSION = 1;

export interface OffenseTeamsExport {
  format: typeof TEAMS_EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  teams: SavedOffenseTeam[];
}

export function buildTeamsExport(teams: SavedOffenseTeam[], now: Date = new Date()): OffenseTeamsExport {
  return { format: TEAMS_EXPORT_FORMAT, version: TEAMS_EXPORT_VERSION, exportedAt: now.toISOString(), teams };
}

// Reads an exported file. Throws a user-presentable Error for something that isn't a teams export;
// individual teams that are malformed or over the editor's limits (the same ones Save enforces) are
// skipped and counted rather than failing the whole file.
export function parseTeamsImport(text: string): { teams: SavedOffenseTeam[]; invalid: number } {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const { format, version, teams: entries } = (file ?? {}) as { format?: unknown; version?: unknown; teams?: unknown };
  if (format !== TEAMS_EXPORT_FORMAT) throw new Error("That file isn't a TacOps offense teams export.");
  if (typeof version !== "number" || version > TEAMS_EXPORT_VERSION) {
    throw new Error("That export is from a newer version of TacOps.");
  }
  if (!Array.isArray(entries)) throw new Error("That export has no teams list.");

  const teams: SavedOffenseTeam[] = [];
  let invalid = 0;
  for (const entry of entries) {
    const [parsed] = parseOffenseTeams([entry]);
    const rawName = (entry as { name?: unknown } | null)?.name;
    const name = parsed?.name.trim() ?? "";
    const nameTooLong = typeof rawName === "string" && rawName.trim().length > MAX_TEAM_NAME_LENGTH;
    if (!parsed || nameTooLong || !isTeamSavable(name, parsed.team)) {
      invalid++;
      continue;
    }
    teams.push({ name, team: parsed.team });
  }
  return { teams, invalid };
}

const teamSignature = (saved: SavedOffenseTeam) => JSON.stringify([saved.name.trim().toLowerCase(), saved.team]);

export interface TeamsMergeResult {
  teams: SavedOffenseTeam[];
  added: number;
  skippedDuplicates: number;
  skippedOverLimit: number;
}

// Adds imported teams after the existing ones. Existing teams are never changed or removed; an
// imported team identical to one already saved (same name and units) is skipped, and anything past
// MAX_OFFENSE_TEAMS is dropped.
export function mergeImportedTeams(existing: SavedOffenseTeam[], imported: SavedOffenseTeam[]): TeamsMergeResult {
  const known = new Set(existing.map(teamSignature));
  const teams = [...existing];
  let added = 0;
  let skippedDuplicates = 0;
  let skippedOverLimit = 0;
  for (const saved of imported) {
    const signature = teamSignature(saved);
    if (known.has(signature)) {
      skippedDuplicates++;
    } else if (teams.length >= MAX_OFFENSE_TEAMS) {
      skippedOverLimit++;
    } else {
      known.add(signature);
      teams.push(saved);
      added++;
    }
  }
  return { teams, added, skippedDuplicates, skippedOverLimit };
}
