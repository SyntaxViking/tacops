import { describe, expect, it, vi } from "vitest";
import { relevantPlanetIds } from "./poller";

// A made-up season, so these tests check the rule (which planets count in which phase) and not any
// real season's planet counts.
vi.mock("../src/assets/seasons", () => ({
  getPlanetData: () => [
    { planetId: "a", zone: 0 },
    { planetId: "b", zone: 0 },
    { planetId: "c", zone: 1 },
    { planetId: "d", zone: 2 },
    { planetId: "e", zone: 2 },
    { planetId: "f", zone: 2 },
  ],
  getSectorMapData: () => ({ planets: [], connections: [] }),
}));

describe("relevantPlanetIds", () => {
  it("returns every planet during STRUGGLE, whatever zone is active", () => {
    expect(relevantPlanetIds("STRUGGLE", null)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(relevantPlanetIds("STRUGGLE", 1)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("returns just the active zone's planets during CRUSADE", () => {
    expect(relevantPlanetIds("CRUSADE", 0)).toEqual(["a", "b"]);
    expect(relevantPlanetIds("CRUSADE", 1)).toEqual(["c"]);
    expect(relevantPlanetIds("CRUSADE", 2)).toEqual(["d", "e", "f"]);
  });

  it("returns nothing for a CRUSADE zone that has no planets", () => {
    expect(relevantPlanetIds("CRUSADE", 9)).toEqual([]);
  });

  it("returns nothing during DOWNTIME or an unknown phase", () => {
    expect(relevantPlanetIds("DOWNTIME", null)).toEqual([]);
    expect(relevantPlanetIds(null, null)).toEqual([]);
  });

  it("returns nothing for CRUSADE with no active zone", () => {
    expect(relevantPlanetIds("CRUSADE", null)).toEqual([]);
  });
});
