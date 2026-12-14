import { describe, expect, it } from "vitest";
import {
  MAX_OFFENSE_TEAMS,
  TEAMS_EXPORT_FORMAT,
  buildTeamsExport,
  mergeImportedTeams,
  parseTeamsImport,
  addUnit,
  countTeamsPerUnit,
  emptyTeam,
  isTeamAvailable,
  orderTeamsForAttack,
  isTeamSavable,
  moveUnit,
  parseOffenseTeams,
  sortTeams,
  sortUnitIds,
  teamLimitViolations,
  teamTotalPower,
  unitOrderById,
  type OffenseTeam,
  type SavedOffenseTeam,
} from "./offense-teams";

const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);

describe("addUnit / moveUnit", () => {
  it("adds a character and a mow to core, and doesn't mutate the original", () => {
    const empty = emptyTeam();
    const team = addUnit(addUnit(empty, "character", "a"), "mow", "m");
    expect(team).toEqual([["a"], [], ["m"], []]);
    expect(empty).toEqual([[], [], [], []]);
  });

  it("ignores a unit that's already in the team, in either slot", () => {
    const team: OffenseTeam = [["a"], ["b"], [], []];
    expect(addUnit(team, "character", "a")).toBe(team);
    expect(addUnit(team, "character", "b")).toBe(team);
  });

  it("treats a character and a mow with the same id as different units", () => {
    const team = addUnit([["x"], [], [], []], "mow", "x");
    expect(team).toEqual([["x"], [], ["x"], []]);
  });

  it("moves between core and flex, and removes", () => {
    let team: OffenseTeam = [["a", "b"], [], ["m"], []];
    team = moveUnit(team, "character", "a", "flex");
    expect(team).toEqual([["b"], ["a"], ["m"], []]);
    team = moveUnit(team, "mow", "m", "flex");
    expect(team).toEqual([["b"], ["a"], [], ["m"]]);
    team = moveUnit(team, "character", "a", "remove");
    expect(team).toEqual([["b"], [], [], ["m"]]);
  });

  it("returns the same team when moving a unit that isn't in it", () => {
    const team: OffenseTeam = [["a"], [], [], []];
    expect(moveUnit(team, "character", "zzz", "flex")).toBe(team);
  });
});

describe("teamLimitViolations / isTeamSavable", () => {
  it("accepts a team exactly at every limit", () => {
    const team: OffenseTeam = [ids("c", 5), ids("f", 5), ["m0"], ids("fm", 4)];
    expect(teamLimitViolations("x".repeat(20), team)).toEqual([]);
    expect(isTeamSavable("x".repeat(20), team)).toBe(true);
  });

  it("flags 6 core characters", () => {
    const violations = teamLimitViolations("", [ids("c", 6), [], [], []]);
    expect(violations).toEqual(["Core characters: 6 (max 5)"]);
  });

  it("flags 2 core mows", () => {
    expect(teamLimitViolations("", [[], [], ids("m", 2), []])).toEqual(["Core machines of war: 2 (max 1)"]);
  });

  it("flags 11 characters in total even when core is within its limit", () => {
    expect(teamLimitViolations("", [ids("c", 5), ids("f", 6), [], []])).toEqual(["Core + flex characters: 11 (max 10)"]);
  });

  it("flags 6 mows in total even when core is within its limit", () => {
    expect(teamLimitViolations("", [[], [], ["m0"], ids("f", 5)])).toEqual(["Core + flex machines of war: 6 (max 5)"]);
  });

  it("flags a 21 character name and reports every exceeded limit together", () => {
    const violations = teamLimitViolations("x".repeat(21), [ids("c", 6), [], ids("m", 2), []]);
    expect(violations).toEqual([
      "Core characters: 6 (max 5)",
      "Core machines of war: 2 (max 1)",
      "Team name length: 21 (max 20)",
    ]);
    expect(isTeamSavable("x".repeat(21), [ids("c", 6), [], [], []])).toBe(false);
  });

  it("doesn't allow saving an empty team", () => {
    expect(isTeamSavable("name", emptyTeam())).toBe(false);
  });
});

describe("countTeamsPerUnit", () => {
  const teams: SavedOffenseTeam[] = [
    { name: "a", team: [["x", "y"], [], ["m"], []] },
    { name: "b", team: [["x"], ["y"], [], []] },
    { name: "c", team: [[], ["x"], ["m"], []] },
  ];

  it("counts each saved team once per unit", () => {
    const counts = countTeamsPerUnit(teams);
    expect(counts.get("x")).toBe(3);
    expect(counts.get("y")).toBe(2);
    expect(counts.get("m")).toBe(2);
    expect(counts.get("nobody")).toBeUndefined();
  });

  it("skips the team being edited", () => {
    const counts = countTeamsPerUnit(teams, 0);
    expect(counts.get("x")).toBe(2);
    expect(counts.get("y")).toBe(1);
  });
});

describe("teamTotalPower", () => {
  it("sums core and flex, characters and mows, treating unknown units as 0", () => {
    const power = new Map([
      ["a", 100],
      ["b", 50],
      ["m", 25],
    ]);
    expect(teamTotalPower([["a"], ["b", "ghost"], ["m"], []], power)).toBe(175);
  });
});

describe("sortTeams", () => {
  const power = new Map([
    ["a", 10],
    ["b", 30],
    ["c", 20],
  ]);
  const teams: SavedOffenseTeam[] = [
    { name: "Zeta", team: [["a"], [], [], []] },
    { name: "", team: [["b"], [], [], []] },
    { name: "alpha", team: [["c"], [], [], []] },
    { name: "Beta", team: [["c"], [], [], []] },
  ];

  it("sorts by total power descending, then name, and keeps original indexes", () => {
    const sorted = sortTeams(teams, "power", power);
    expect(sorted.map((s) => s.index)).toEqual([1, 2, 3, 0]);
  });

  it("sorts by name case-insensitively with unnamed teams last", () => {
    const sorted = sortTeams(teams, "name", power);
    expect(sorted.map((s) => s.saved.name)).toEqual(["alpha", "Beta", "Zeta", ""]);
  });

  it("doesn't reorder the input array", () => {
    sortTeams(teams, "name", power);
    expect(teams[0].name).toBe("Zeta");
  });
});

describe("sortUnitIds", () => {
  const lookup = new Map([
    ["a", { name: "Zed", power: 10 }],
    ["b", { name: "Amy", power: 30 }],
    ["c", { name: "Bob", power: 30 }],
    ["d", { name: "Cat" }],
  ]);

  it("sorts by power descending with name as the tie-breaker and powerless units last", () => {
    expect(sortUnitIds(["a", "b", "c", "d"], "power", lookup)).toEqual(["b", "c", "a", "d"]);
  });

  it("sorts by short name", () => {
    expect(sortUnitIds(["a", "b", "c", "d"], "name", lookup)).toEqual(["b", "c", "d", "a"]);
  });

  it("puts ids the lookup doesn't know about last", () => {
    expect(sortUnitIds(["mystery", "a"], "name", lookup)).toEqual(["a", "mystery"]);
  });
});

describe("unitOrderById", () => {
  const lookup = new Map([
    ["a", { name: "Zed", power: 10 }],
    ["b", { name: "Amy", power: 30 }],
    ["d", { name: "Cat" }],
  ]);

  it("ranks ids in sortUnitIds order", () => {
    expect([...unitOrderById(["a", "b", "d"], "power", lookup)]).toEqual([
      ["b", 0],
      ["a", 1],
      ["d", 2],
    ]);
    expect(unitOrderById(["a", "b", "d"], "name", lookup).get("a")).toBe(2);
  });

  it("ranks ids the lookup doesn't know about last", () => {
    expect(unitOrderById(["mystery", "a"], "name", lookup).get("mystery")).toBe(1);
  });
});

describe("parseOffenseTeams", () => {
  it("returns an empty list for anything that isn't an array", () => {
    expect(parseOffenseTeams(null)).toEqual([]);
    expect(parseOffenseTeams("nope")).toEqual([]);
    expect(parseOffenseTeams({})).toEqual([]);
  });

  it("drops malformed entries and keeps good ones", () => {
    const parsed = parseOffenseTeams([
      { name: "ok", team: [["a"], [], [], []] },
      { name: "short", team: [["a"], []] },
      { name: "badIds", team: [[1], [], [], []] },
      null,
      "x",
      { team: [[], [], [], ["m"]] },
    ]);
    expect(parsed).toEqual([
      { name: "ok", team: [["a"], [], [], []] },
      { name: "", team: [[], [], [], ["m"]] },
    ]);
  });

  it("de-duplicates ids within a team", () => {
    const parsed = parseOffenseTeams([{ name: "d", team: [["a", "a"], ["a", "b"], [], []] }]);
    expect(parsed[0].team).toEqual([["a"], ["b"], [], []]);
  });

  it("caps the list at the maximum", () => {
    const many = Array.from({ length: MAX_OFFENSE_TEAMS + 5 }, (_, i) => ({ name: `t${i}`, team: [["a"], [], [], []] }));
    expect(parseOffenseTeams(many)).toHaveLength(MAX_OFFENSE_TEAMS);
  });
});

describe("parseOffenseTeams hardening", () => {
  it("trims names to 20 characters", () => {
    const [saved] = parseOffenseTeams([{ name: "x".repeat(30), team: [["a"], [], [], []] }]);
    expect(saved.name).toHaveLength(20);
  });

  it("drops teams with empty or oversized ids, or too many units", () => {
    expect(parseOffenseTeams([{ name: "a", team: [[""], [], [], []] }])).toEqual([]);
    expect(parseOffenseTeams([{ name: "a", team: [["x".repeat(65)], [], [], []] }])).toEqual([]);
    expect(parseOffenseTeams([{ name: "a", team: [ids("c", 41), [], [], []] }])).toEqual([]);
  });
});

describe("export / import", () => {
  const teams: SavedOffenseTeam[] = [
    { name: "Alpha", team: [["a", "b"], ["c"], ["m"], []] },
    { name: "Beta", team: [["d"], [], [], ["n"]] },
  ];
  const fileOf = (entries: unknown) => JSON.stringify({ format: TEAMS_EXPORT_FORMAT, version: 1, teams: entries });

  it("round-trips an export", () => {
    const exported = buildTeamsExport(teams, new Date("2026-12-11T10:00:00Z"));
    expect(exported.exportedAt).toBe("2026-12-11T10:00:00.000Z");
    expect(parseTeamsImport(JSON.stringify(exported))).toEqual({ teams, invalid: 0 });
  });

  it("rejects files that aren't a teams export", () => {
    expect(() => parseTeamsImport("not json")).toThrow(/valid JSON/);
    expect(() => parseTeamsImport(JSON.stringify({ hello: 1 }))).toThrow(/offense teams export/);
    expect(() => parseTeamsImport(JSON.stringify({ format: TEAMS_EXPORT_FORMAT, version: 99, teams: [] }))).toThrow(/newer version/);
    expect(() => parseTeamsImport(JSON.stringify({ format: TEAMS_EXPORT_FORMAT, version: 1 }))).toThrow(/no teams/);
    expect(() => parseTeamsImport("null")).toThrow(/offense teams export/);
  });

  it("skips and counts malformed, empty, over-limit and long-named teams", () => {
    const result = parseTeamsImport(
      fileOf([
        { name: "ok", team: [["a"], [], [], []] },
        { name: "empty", team: [[], [], [], []] },
        { name: "too many", team: [ids("c", 6), [], [], []] },
        { name: "x".repeat(21), team: [["a"], [], [], []] },
        { name: "bad shape", team: [["a"]] },
        "junk",
        null,
      ]),
    );
    expect(result.teams).toEqual([{ name: "ok", team: [["a"], [], [], []] }]);
    expect(result.invalid).toBe(6);
  });

  it("merges after existing teams, skipping duplicates and anything past 20", () => {
    const existing: SavedOffenseTeam[] = [{ name: "Alpha", team: [["a", "b"], ["c"], ["m"], []] }];
    const result = mergeImportedTeams(existing, [
      { name: "alpha ", team: [["a", "b"], ["c"], ["m"], []] }, // same name (case/space-insensitive) and units
      { name: "Beta", team: [["d"], [], [], []] },
      { name: "Beta", team: [["d"], [], [], []] }, // duplicate within the file
    ]);
    expect(result.teams.map((t) => t.name)).toEqual(["Alpha", "Beta"]);
    expect(result).toMatchObject({ added: 1, skippedDuplicates: 2, skippedOverLimit: 0 });

    const nearlyFull = Array.from({ length: MAX_OFFENSE_TEAMS - 1 }, (_, i) => ({ name: `t${i}`, team: [[`u${i}`], [], [], []] as OffenseTeam }));
    const overflow = mergeImportedTeams(nearlyFull, [
      { name: "x", team: [["x1"], [], [], []] },
      { name: "y", team: [["y1"], [], [], []] },
    ]);
    expect(overflow.teams).toHaveLength(MAX_OFFENSE_TEAMS);
    expect(overflow).toMatchObject({ added: 1, skippedOverLimit: 1 });
    expect(nearlyFull).toHaveLength(MAX_OFFENSE_TEAMS - 1); // input untouched
  });

  it("changes nothing when there is nothing new", () => {
    const result = mergeImportedTeams(teams, []);
    expect(result.teams).toEqual(teams);
    expect(result.added).toBe(0);
  });
});

describe("isTeamAvailable / orderTeamsForAttack", () => {
  const used = new Set(["c1", "m1", "f1"]);

  it("is unavailable when any core character or core mow has been used", () => {
    expect(isTeamAvailable([["a", "c1"], [], ["m"], []], used)).toBe(false);
    expect(isTeamAvailable([["a"], [], ["m1"], []], used)).toBe(false);
  });

  it("ignores used flex units", () => {
    expect(isTeamAvailable([["a"], ["f1"], ["m"], ["m1"]], used)).toBe(true);
  });

  it("is available when nothing has been used", () => {
    expect(isTeamAvailable([["a"], [], [], []], new Set())).toBe(true);
  });

  const power = new Map([
    ["a", 50],
    ["b", 40],
    ["c1", 90],
    ["d", 10],
    ["e", 30],
  ]);
  const teams: SavedOffenseTeam[] = [
    { name: "Dd", team: [["d"], [], [], []] }, // available, power 10
    { name: "Strong", team: [["c1"], [], [], []] }, // unavailable, power 90
    { name: "Bb", team: [["b"], [], [], []] }, // available, power 40
    { name: "Aa", team: [["a"], ["f1"], [], []] }, // available (only flex used), power 50
    { name: "Ee", team: [["e"], [], ["m1"], []] }, // unavailable (core mow), power 30
  ];

  it("puts unavailable teams last and keeps the sort order within each group (by power)", () => {
    const result = orderTeamsForAttack(teams, "power", power, used);
    expect(result.map((r) => r.saved.name)).toEqual(["Aa", "Bb", "Dd", "Strong", "Ee"]);
    expect(result.map((r) => r.available)).toEqual([true, true, true, false, false]);
  });

  it("keeps the sort order within each group (by name) and the original index", () => {
    const result = orderTeamsForAttack(teams, "name", power, used);
    expect(result.map((r) => r.saved.name)).toEqual(["Aa", "Bb", "Dd", "Ee", "Strong"]);
    expect(result.find((r) => r.saved.name === "Aa")?.index).toBe(3);
  });

  it("leaves everything in sort order when nothing has been used", () => {
    expect(orderTeamsForAttack(teams, "name", power, new Set()).map((r) => r.saved.name)).toEqual(["Aa", "Bb", "Dd", "Ee", "Strong"]);
  });
});
