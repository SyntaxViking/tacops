import { describe, expect, it } from "vitest";
import { SEASON_SCHEDULE } from "../../season";
import { getPlanetData, getSectorMapData } from "./index";

interface PlanetEntry {
  planetId: string;
  name: string;
  zone: number;
}
interface SectorPlanet {
  planetId: string;
  zone: number;
  type: string;
  positionX: number;
  positionY: number;
}
interface SectorMap {
  planets: SectorPlanet[];
  connections: { planet1: string; planet2: string }[];
}

// Not part of any one season: this walks SEASON_SCHEDULE, so a newly added season is checked
// automatically. Each season is looked up at the moment it becomes active (the previous season's
// endsAt, or epoch 0 for the first), which also proves the schedule resolves to that season's files.
const seasons = SEASON_SCHEDULE.map((entry, i) => ({
  season: entry.season,
  startsAt: i === 0 ? 0 : SEASON_SCHEDULE[i - 1].endsAt!,
}));

// Suns and "notplayable" planets are scenery: planet-data.json may list them, but they aren't
// playable planets, so they're exempt from the playable-planet cross-check below.
const isScenery = (planetId: string) => planetId.startsWith("sun_") || planetId.startsWith("notplayable");
const isPlayableSectorPlanet = (p: SectorPlanet) => p.type !== "NotPlayable" && !isScenery(p.planetId);

describe.each(seasons)("season $season's bundled map data", ({ startsAt }) => {
  const planets = getPlanetData(startsAt) as PlanetEntry[];
  const sectorMap = getSectorMapData(startsAt) as SectorMap;
  const playable = sectorMap.planets.filter(isPlayableSectorPlanet);

  it("has uniquely identified, named planets in whole-number zones", () => {
    expect(planets.length).toBeGreaterThan(0);
    expect(new Set(planets.map((p) => p.planetId)).size).toBe(planets.length);
    for (const p of planets) {
      expect(p.name.trim(), p.planetId).not.toBe("");
      expect(Number.isInteger(p.zone), p.planetId).toBe(true);
    }
  });

  it("has a planet-data entry for every playable planet on the sector map, and vice versa", () => {
    const dataIds = new Set(planets.filter((p) => !isScenery(p.planetId)).map((p) => p.planetId));
    const mapIds = new Set(playable.map((p) => p.planetId));
    expect([...mapIds].filter((id) => !dataIds.has(id))).toEqual([]);
    expect([...dataIds].filter((id) => !mapIds.has(id))).toEqual([]);
  });

  it("agrees between planet-data and the sector map on each playable planet's zone", () => {
    const zoneById = new Map(planets.map((p) => [p.planetId, p.zone]));
    const wrong = playable.filter((p) => zoneById.get(p.planetId) !== p.zone).map((p) => p.planetId);
    expect(wrong).toEqual([]);
  });

  it("gives every sector map node a unique id and numeric position", () => {
    expect(new Set(sectorMap.planets.map((p) => p.planetId)).size).toBe(sectorMap.planets.length);
    for (const p of sectorMap.planets) {
      expect(Number.isFinite(p.positionX), p.planetId).toBe(true);
      expect(Number.isFinite(p.positionY), p.planetId).toBe(true);
      expect(Number.isInteger(p.zone), p.planetId).toBe(true);
    }
  });

  it("only connects planets that exist on the sector map, and leaves no playable planet unreachable", () => {
    const ids = new Set(sectorMap.planets.map((p) => p.planetId));
    const dangling = sectorMap.connections.filter((c) => !ids.has(c.planet1) || !ids.has(c.planet2));
    expect(dangling).toEqual([]);
    const connected = new Set(sectorMap.connections.flatMap((c) => [c.planet1, c.planet2]));
    expect(playable.filter((p) => !connected.has(p.planetId)).map((p) => p.planetId)).toEqual([]);
  });
});
