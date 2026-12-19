import { describe, expect, it } from "vitest";
import { getPvpCharacterDetails, getPvpEquipmentDetail } from "./pvp-character-details";
import { getPvpCharacterSlot, getPvpEquipmentSlot } from "./pvp-view-model";
import type { RawPvpItemInstance, RawPvpUnit } from "../api/types";

const itemsById: Record<string, RawPvpItemInstance> = {
  "1": { itemId: "I_Block_C002", level: 3 },
  "2": { itemId: "R_Crit_RelicBoltPistol", level: 1 },
};

const unit: RawPvpUnit = {
  progressionIndex: 16,
  rank: 17,
  active: 50,
  passive: 51,
  items: { Slot1: "1", Slot2: "2" },
};

describe("getPvpEquipmentDetail", () => {
  it("lists a relic's chances as percentages and its other stats as flat values", () => {
    const detail = getPvpEquipmentDetail(getPvpEquipmentSlot("2", itemsById)!);
    expect(detail.isRelic).toBe(true);
    expect(detail.level).toBe(1);
    expect(detail.maxLevel).toBeGreaterThan(1);
    expect(detail.stats).toEqual([
      { label: "Crit chance", value: "35%" },
      { label: "Crit damage", value: "+1050" },
    ]);
  });

  it("reports the item's level against its max level", () => {
    const detail = getPvpEquipmentDetail(getPvpEquipmentSlot("1", itemsById)!);
    expect(detail.level).toBe(3);
    expect(detail.isRelic).toBe(false);
    expect(detail.stats.length).toBeGreaterThan(0);
  });
});

describe("getPvpCharacterDetails", () => {
  it("resolves stats, attacks, traits and equipment for a fielded character", () => {
    const slot = getPvpCharacterSlot("ultraTigurius", unit, itemsById)!;
    const details = slot.details!;
    expect(details.health).toBeGreaterThan(0);
    expect(details.damage).toBeGreaterThan(0);
    expect(details.armor).toBeGreaterThan(0);
    expect(details.melee).toMatchObject({ damageType: "Physical", hits: 1, range: null });
    expect(details.ranged).toMatchObject({ damageType: "Psychic", hits: 1, range: 2 });
    expect(details.traits.map((t) => t.trait)).toEqual(["Psyker"]);
    expect(details.equipment.map((e) => e?.itemId ?? null)).toEqual(["I_Block_C002", "R_Crit_RelicBoltPistol", null]);
  });

  it("folds equipped items into the totals", () => {
    const bare = getPvpCharacterSlot("ultraTigurius", { ...unit, items: {} }, itemsById)!.details!;
    const equipped = getPvpCharacterSlot("ultraTigurius", unit, itemsById)!.details!;
    expect(bare.crit).toBeNull();
    expect(equipped.crit).toEqual({ chance: 35, damage: 1050 });
  });

  it("returns null for a character the bundled data doesn't know", () => {
    expect(getPvpCharacterDetails("notARealCharacterId", unit, itemsById, [null, null, null])).toBeNull();
  });
});
