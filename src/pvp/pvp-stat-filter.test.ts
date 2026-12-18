import { describe, expect, it } from "vitest";
import { parseFilterInput, unitMeetsStatFilter } from "./pvp-stat-filter";
import { getPvpCharacterSlot } from "./pvp-view-model";
import type { PvpMowSlot, PvpUnitSlot } from "./pvp-view-model";

describe("parseFilterInput", () => {
  it("treats empty and whitespace as no limit, with no warning", () => {
    expect(parseFilterInput("")).toEqual({ value: null, warning: null });
    expect(parseFilterInput("   ")).toEqual({ value: null, warning: null });
  });

  it("accepts positive integers", () => {
    expect(parseFilterInput("500")).toEqual({ value: 500, warning: null });
    expect(parseFilterInput(" 12 ")).toEqual({ value: 12, warning: null });
    expect(parseFilterInput("3.0")).toEqual({ value: 3, warning: null });
  });

  it("warns on zero and negatives, applying no limit", () => {
    expect(parseFilterInput("0").value).toBeNull();
    expect(parseFilterInput("0").warning).not.toBeNull();
    expect(parseFilterInput("-5").warning).not.toBeNull();
  });

  it("warns on non-integral and non-numeric entries", () => {
    expect(parseFilterInput("1.5")).toMatchObject({ value: null });
    expect(parseFilterInput("1.5").warning).toMatch(/whole/);
    expect(parseFilterInput("abc").warning).not.toBeNull();
    expect(parseFilterInput("1e3").warning).not.toBeNull();
    expect(parseFilterInput("Infinity").warning).not.toBeNull();
  });
});

describe("unitMeetsStatFilter", () => {
  const none = { minHealth: null, maxArmorBigTarget: null, maxArmorOther: null };
  const slot = getPvpCharacterSlot("ultraTigurius", { progressionIndex: 16, rank: 17 }, {})!;
  const { health, armor } = slot.details!;
  // Same unit, flagged as a Big Target, to exercise the separate limit without needing a real one.
  const bigTarget: PvpUnitSlot = { ...slot, details: { ...slot.details!, isBigTarget: true } };

  it("passes everything when no limits are set", () => {
    expect(unitMeetsStatFilter(slot, none)).toBe(true);
  });

  it("requires at least the minimum health (inclusive)", () => {
    expect(unitMeetsStatFilter(slot, { ...none, minHealth: health })).toBe(true);
    expect(unitMeetsStatFilter(slot, { ...none, minHealth: health + 1 })).toBe(false);
  });

  it("applies the non-big-target armor limit to ordinary characters only", () => {
    expect(unitMeetsStatFilter(slot, { ...none, maxArmorOther: armor })).toBe(true);
    expect(unitMeetsStatFilter(slot, { ...none, maxArmorOther: armor - 1 })).toBe(false);
    expect(unitMeetsStatFilter(slot, { ...none, maxArmorBigTarget: 1 })).toBe(true);
  });

  it("applies the big-target armor limit to Big Target characters only", () => {
    expect(unitMeetsStatFilter(bigTarget, { ...none, maxArmorBigTarget: armor })).toBe(true);
    expect(unitMeetsStatFilter(bigTarget, { ...none, maxArmorBigTarget: armor - 1 })).toBe(false);
    expect(unitMeetsStatFilter(bigTarget, { ...none, maxArmorOther: 1 })).toBe(true);
  });

  it("fails a Machine of War when any filter is active, and passes it when none is", () => {
    const mow = { kind: "mow" } as PvpMowSlot;
    expect(unitMeetsStatFilter(mow, none)).toBe(true);
    expect(unitMeetsStatFilter(mow, { ...none, minHealth: 1 })).toBe(false);
    expect(unitMeetsStatFilter(mow, { ...none, maxArmorBigTarget: 1 })).toBe(false);
    expect(unitMeetsStatFilter(mow, { ...none, maxArmorOther: 1 })).toBe(false);
  });

  it("never filters out a character it can't judge", () => {
    const noDetails: PvpUnitSlot = { ...slot, details: null };
    expect(unitMeetsStatFilter(noDetails, { minHealth: 1e9, maxArmorBigTarget: 1, maxArmorOther: 1 })).toBe(true);
  });
});
