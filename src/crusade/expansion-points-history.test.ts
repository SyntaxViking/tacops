import { describe, expect, it } from "vitest";
import {
  appendExpansionPointsSample,
  computeExpansionHourlyRate,
  parseExpansionPointsHistory,
  sumExpansionPoints,
  type ExpansionPointsSample,
} from "./expansion-points-history";
import type { CrusadePlanet } from "../api/types";

const MIN = 60_000;
const HOUR = 60 * MIN;

describe("sumExpansionPoints", () => {
  it("sums pointsFor and pointsAgainst across planets, treating missing values as 0", () => {
    const planets: CrusadePlanet[] = [
      { planetId: "a", name: "A", zone: 0, pointsFor: 10, pointsAgainst: 4 },
      { planetId: "b", name: "B", zone: 0, pointsFor: 5 },
      { planetId: "c", name: "C", zone: 1 },
    ];
    expect(sumExpansionPoints(planets)).toEqual({ imperial: 15, devastation: 4 });
  });

  it("is zero for an empty map", () => {
    expect(sumExpansionPoints([])).toEqual({ imperial: 0, devastation: 0 });
  });
});

describe("appendExpansionPointsSample", () => {
  it("appends [time, imperial, devastation] to an empty history", () => {
    expect(appendExpansionPointsSample([], 1000, { imperial: 7, devastation: 3 })).toEqual([[1000, 7, 3]]);
  });

  it("keeps every sample while the whole history is under an hour", () => {
    let samples: ExpansionPointsSample[] = [];
    for (let i = 0; i < 6; i++) samples = appendExpansionPointsSample(samples, i * 5 * MIN, { imperial: i, devastation: 0 });
    expect(samples).toHaveLength(6);
  });

  it("trims so the oldest kept sample is the latest one at least an hour before the newest", () => {
    let samples: ExpansionPointsSample[] = [];
    // One sample every 5 minutes for 3 hours.
    for (let t = 0; t <= 3 * HOUR; t += 5 * MIN) samples = appendExpansionPointsSample(samples, t, { imperial: t, devastation: 0 });
    const newest = samples[samples.length - 1][0];
    const oldest = samples[0][0];
    expect(newest).toBe(3 * HOUR);
    expect(oldest).toBe(2 * HOUR); // exactly an hour back with 5-minute spacing
    // No sample older than that survives, and the second-oldest is NOT already an hour back (else
    // the oldest would be redundant).
    expect(samples[1][0]).toBeGreaterThan(newest - HOUR);
    expect(samples).toHaveLength(13);
  });

  it("keeps one sample slightly more than an hour back when spacing doesn't line up", () => {
    let samples: ExpansionPointsSample[] = [];
    for (let t = 0; t <= 3 * HOUR; t += 7 * MIN) samples = appendExpansionPointsSample(samples, t, { imperial: t, devastation: 0 });
    const newest = samples[samples.length - 1][0];
    expect(newest - samples[0][0]).toBeGreaterThanOrEqual(HOUR);
    expect(newest - samples[0][0]).toBeLessThan(HOUR + 7 * MIN);
    expect(newest - samples[1][0]).toBeLessThan(HOUR);
  });

  it("ignores a sample that isn't newer than the latest stored one", () => {
    const samples: ExpansionPointsSample[] = [[2000, 1, 1]];
    expect(appendExpansionPointsSample(samples, 2000, { imperial: 9, devastation: 9 })).toEqual(samples);
    expect(appendExpansionPointsSample(samples, 1000, { imperial: 9, devastation: 9 })).toEqual(samples);
  });

  it("does not mutate its input", () => {
    const samples: ExpansionPointsSample[] = [[1000, 1, 1]];
    appendExpansionPointsSample(samples, 2000, { imperial: 2, devastation: 2 });
    expect(samples).toEqual([[1000, 1, 1]]);
  });
});

describe("parseExpansionPointsHistory", () => {
  it("round-trips a stored array", () => {
    const samples: ExpansionPointsSample[] = [
      [1, 2, 3],
      [4, 5, 6],
    ];
    expect(parseExpansionPointsHistory(JSON.stringify(samples))).toEqual(samples);
  });

  it.each([[null], [undefined], [""], ["not json"], ["{}"], ["[[1,2]]"], ['[[1,2,"x"]]'], ["[1,2,3]"]])("returns [] for %s", (input) => {
    expect(parseExpansionPointsHistory(input as string | null | undefined)).toEqual([]);
  });
});

describe("computeExpansionHourlyRate", () => {
  it("is 0 with no history", () => {
    expect(computeExpansionHourlyRate([], { imperial: 100, devastation: 50 }, HOUR)).toEqual({ imperial: 0, devastation: 0 });
  });

  it("is the gain over the last hour when the history covers an hour", () => {
    const samples: ExpansionPointsSample[] = [
      [0, 100, 40],
      [30 * MIN, 150, 60],
    ];
    const rate = computeExpansionHourlyRate(samples, { imperial: 400, devastation: 100 }, HOUR);
    expect(rate).toEqual({ imperial: 300, devastation: 60 });
  });

  it("scales up to an hourly figure when there's under an hour of history", () => {
    const samples: ExpansionPointsSample[] = [[0, 100, 0]];
    // 30 minutes elapsed, +50 imperial -> 100/hour.
    const rate = computeExpansionHourlyRate(samples, { imperial: 150, devastation: 0 }, 30 * MIN);
    expect(rate.imperial).toBeCloseTo(100);
    expect(rate.devastation).toBeCloseTo(0);
  });

  it("goes negative when a side loses points", () => {
    const samples: ExpansionPointsSample[] = [[0, 100, 100]];
    const rate = computeExpansionHourlyRate(samples, { imperial: 80, devastation: 100 }, HOUR);
    expect(rate.imperial).toBe(-20);
  });
});
