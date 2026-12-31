import { describe, expect, it } from "vitest";
import { formatXpProgress, getXpProgress } from "./xp-levels";

describe("getXpProgress", () => {
  // Real player data: a level-26 unit with 19,396 total XP; level 26 starts at 19,200 and level 27
  // at 24,700.
  it("measures total XP against the start and end of the current level", () => {
    expect(getXpProgress(26, 19_396)).toEqual({ into: 196, needed: 5_500 });
  });

  it("is right at the first level boundary (just reached the level)", () => {
    expect(getXpProgress(26, 19_200)).toEqual({ into: 0, needed: 5_500 });
  });

  it("never reports negative progress for XP below the level's start", () => {
    expect(getXpProgress(26, 100)?.into).toBe(0);
  });

  it("has no next level at the maximum level", () => {
    expect(getXpProgress(65, 7_000_000)).toEqual({ into: null, needed: null });
  });

  it("is null for a level that isn't a positive whole number", () => {
    expect(getXpProgress(0, 10)).toBeNull();
    expect(getXpProgress(-3, 10)).toBeNull();
    expect(getXpProgress(2.5, 10)).toBeNull();
  });
});

describe("formatXpProgress", () => {
  it("formats progress toward the next level", () => {
    expect(formatXpProgress({ into: 1_200, needed: 5_500 })).toBe("1,200 / 5,500 to next");
  });

  it("says Max level when there is no next level", () => {
    expect(formatXpProgress({ into: null, needed: null })).toBe("Max level");
  });

  it("is empty when progress is unknown", () => {
    expect(formatXpProgress(null)).toBe("");
    expect(formatXpProgress(undefined)).toBe("");
  });
});
