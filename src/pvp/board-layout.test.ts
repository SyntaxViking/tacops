import { describe, expect, it } from "vitest";
import { resolveCharacterSpawnPositions, resolveNumberedSpawnPoints, resolveSpawnPositionsForTeam, type SpawnPointManifest } from "./board-layout";

// A real slice of board-assets/spawn-points.json (board C1_02, spawnPointsSetIndex 3) - team 0 is
// the player's own deploy side, team 1 is the opponent's.
const manifest: SpawnPointManifest = {
  C1_02: [
    {
      spawnPointsSetIndex: 3,
      groups: [
        {
          teamWithPlayerIndex: 0,
          machineOfWarPosition: 2,
          spawnPoints: [
            { index: 0, x: 35.45, y: 309.39, column: 0, row: 0, spawnPointType: 0, tag: "", direction: 0, room: -1 },
          ],
        },
        {
          teamWithPlayerIndex: 1,
          machineOfWarPosition: 1,
          spawnPoints: [
            { index: 0, x: 208.52, y: 30.09, column: 4, row: 6, spawnPointType: 0, tag: "", direction: 3, room: -1 },
            { index: 1, x: 165.25, y: 52.91, column: 3, row: 6, spawnPointType: 0, tag: "", direction: 3, room: -1 },
            { index: 2, x: 121.98, y: 30.09, column: 2, row: 6, spawnPointType: 0, tag: "", direction: 3, room: -1 },
            { index: 3, x: 208.52, y: 81.23, column: 4, row: 5, spawnPointType: 0, tag: "", direction: 3, room: -1 },
            { index: 4, x: 78.71, y: 58.42, column: 1, row: 6, spawnPointType: 0, tag: "", direction: 3, room: -1 },
          ],
        },
      ],
    },
  ],
};

const lineup = ["ultraTigurius", "ultraEliminatorSgt", "ultraInceptorSgt", "ultraApothecary", "ultraCalgar"];

describe("resolveCharacterSpawnPositions", () => {
  it("picks the opponent's (teamWithPlayerIndex 1) group for the requested spawnPointsSet, pairing lineup order to spawn point order", () => {
    const positions = resolveCharacterSpawnPositions(manifest, "C1_02", 3, lineup);
    expect(positions).toEqual([
      { characterId: "ultraTigurius", x: 208.52, y: 30.09 },
      { characterId: "ultraEliminatorSgt", x: 165.25, y: 52.91 },
      { characterId: "ultraInceptorSgt", x: 121.98, y: 30.09 },
      { characterId: "ultraApothecary", x: 208.52, y: 81.23 },
      { characterId: "ultraCalgar", x: 78.71, y: 58.42 },
    ]);
  });

  it("returns an empty array for an unknown board id", () => {
    expect(resolveCharacterSpawnPositions(manifest, "NOT_A_BOARD", 3, lineup)).toEqual([]);
  });

  it("returns an empty array for a spawnPointsSet index the board doesn't have", () => {
    expect(resolveCharacterSpawnPositions(manifest, "C1_02", 99, lineup)).toEqual([]);
  });

  it("caps at however many spawn points the group actually has, rather than throwing on a mismatch", () => {
    const positions = resolveCharacterSpawnPositions(manifest, "C1_02", 3, [...lineup, "ultraTitus"]);
    expect(positions).toHaveLength(5);
  });
});

describe("resolveSpawnPositionsForTeam", () => {
  it("resolves team 0's own group instead of the hardcoded opponent (team 1)", () => {
    const positions = resolveSpawnPositionsForTeam(manifest, "C1_02", 3, 0, ["ultraTigurius"]);
    expect(positions).toEqual([{ characterId: "ultraTigurius", x: 35.45, y: 309.39 }]);
  });

  it("matches resolveCharacterSpawnPositions when asked for team 1", () => {
    expect(resolveSpawnPositionsForTeam(manifest, "C1_02", 3, 1, lineup)).toEqual(resolveCharacterSpawnPositions(manifest, "C1_02", 3, lineup));
  });

  it("returns an empty array for a team index the board has no group for", () => {
    expect(resolveSpawnPositionsForTeam(manifest, "C1_02", 3, 2, lineup)).toEqual([]);
  });
});

describe("resolveNumberedSpawnPoints", () => {
  it("numbers a team's spawn points 1..n in index order, regardless of how they're listed", () => {
    const shuffled: SpawnPointManifest = {
      B: [
        {
          spawnPointsSetIndex: 0,
          groups: [
            {
              teamWithPlayerIndex: 1,
              machineOfWarPosition: 0,
              spawnPoints: [
                { index: 2, x: 30, y: 3, column: 0, row: 0, spawnPointType: 0, tag: "", direction: 0, room: -1 },
                { index: 0, x: 10, y: 1, column: 0, row: 0, spawnPointType: 0, tag: "", direction: 0, room: -1 },
                { index: 1, x: 20, y: 2, column: 0, row: 0, spawnPointType: 0, tag: "", direction: 0, room: -1 },
              ],
            },
          ],
        },
      ],
    };
    expect(resolveNumberedSpawnPoints(shuffled, "B", 0, 1)).toEqual([
      { position: 1, x: 10, y: 1 },
      { position: 2, x: 20, y: 2 },
      { position: 3, x: 30, y: 3 },
    ]);
  });

  it("labels at most 5 points even when the group lists more", () => {
    const many: SpawnPointManifest = {
      B: [
        {
          spawnPointsSetIndex: 0,
          groups: [
            {
              teamWithPlayerIndex: 1,
              machineOfWarPosition: 0,
              spawnPoints: Array.from({ length: 8 }, (_, i) => ({ index: i, x: i, y: i, column: 0, row: 0, spawnPointType: 0, tag: "", direction: 0, room: -1 })),
            },
          ],
        },
      ],
    };
    expect(resolveNumberedSpawnPoints(many, "B", 0, 1).map((p) => p.position)).toEqual([1, 2, 3, 4, 5]);
  });

  it("matches the lineup placement: position n is where lineup[n-1] is placed", () => {
    const numbered = resolveNumberedSpawnPoints(manifest, "C1_02", 3, 1);
    const placed = resolveSpawnPositionsForTeam(manifest, "C1_02", 3, 1, lineup);
    placed.forEach((p, i) => expect(numbered[i]).toMatchObject({ position: i + 1, x: p.x, y: p.y }));
  });

  it("is empty for an unknown board, spawn set or team", () => {
    expect(resolveNumberedSpawnPoints(manifest, "NOPE", 3, 1)).toEqual([]);
    expect(resolveNumberedSpawnPoints(manifest, "C1_02", 99, 1)).toEqual([]);
    expect(resolveNumberedSpawnPoints(manifest, "C1_02", 3, 7)).toEqual([]);
  });
});
