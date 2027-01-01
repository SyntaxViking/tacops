import { describe, expect, it } from "vitest";
import { DEFAULT_XP_CAP_MODE, parseXpCapMode } from "./xp-cap-prefs";

describe("parseXpCapMode", () => {
  it("defaults to the original per-rarity cap", () => {
    expect(DEFAULT_XP_CAP_MODE).toBe("rarity");
    expect(parseXpCapMode(null)).toBe("rarity");
  });

  it("restores a stored maxLevel choice", () => {
    expect(parseXpCapMode("maxLevel")).toBe("maxLevel");
    expect(parseXpCapMode("rarity")).toBe("rarity");
  });

  it("falls back to the default for anything unrecognized", () => {
    expect(parseXpCapMode("")).toBe("rarity");
    expect(parseXpCapMode("level65")).toBe("rarity");
  });
});
