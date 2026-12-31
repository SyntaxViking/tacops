import { describe, expect, it } from "vitest";
import { Rarity } from "../rarity/rarity.enum";
import { estimateXpGain, isXpCapped, MAX_XP_LEVEL } from "./xp-gain";

describe("estimateXpGain", () => {
  it("earns nothing once the character is at their rarity's XP cap", () => {
    expect(isXpCapped(Rarity.Mythic, 60)).toBe(true);
    expect(estimateXpGain(Rarity.Mythic, isXpCapped(Rarity.Mythic, 60), 10_000)).toBe(0);
  });

  it("earns more with higher power", () => {
    expect(estimateXpGain(Rarity.Rare, false, 8000)).toBeGreaterThan(estimateXpGain(Rarity.Rare, false, 2000));
  });

  it("earns more from a higher-rarity operation at the same power", () => {
    expect(estimateXpGain(Rarity.Mythic, false, 5000)).toBeGreaterThan(estimateXpGain(Rarity.Epic, false, 5000));
  });

  it("matches the Mythic-operation fit: about 11.4 * power^0.37", () => {
    expect(estimateXpGain(Rarity.Mythic, false, 10_000)).toBeCloseTo(11.4 * 10_000 ** 0.37, 6);
  });

  it("earns nothing when power is unknown", () => {
    expect(estimateXpGain(Rarity.Rare, false, null)).toBe(0);
  });
});

describe("isXpCapped", () => {
  it('by default ("rarity") caps a character at their own rarity\'s XP level cap', () => {
    expect(isXpCapped(Rarity.Mythic, 59)).toBe(false);
    expect(isXpCapped(Rarity.Mythic, 60)).toBe(true);
    expect(isXpCapped(Rarity.Rare, 26)).toBe(true);
    expect(isXpCapped(Rarity.Rare, 25)).toBe(false);
  });

  it('in "maxLevel" mode only caps characters at the maximum XP level, whatever their rarity', () => {
    // A Rare past its rarity cap still earns XP...
    expect(isXpCapped(Rarity.Rare, 26, "maxLevel")).toBe(false);
    expect(isXpCapped(Rarity.Mythic, 60, "maxLevel")).toBe(false);
    expect(isXpCapped(Rarity.Mythic, MAX_XP_LEVEL - 1, "maxLevel")).toBe(false);
    // ...until the maximum level.
    expect(isXpCapped(Rarity.Rare, MAX_XP_LEVEL, "maxLevel")).toBe(true);
    expect(isXpCapped(Rarity.Mythic, MAX_XP_LEVEL, "maxLevel")).toBe(true);
  });
});
