// Map-wide points history for the Expansion (CRUSADE) phase - the data behind the "Points/hour"
// indicator while Expansion is running. Pure logic shared by the poller (worker/poller.ts, which
// appends a sample every cycle) and the client (src/App.tsx, which turns the stored samples plus the
// live totals into a rate). See migrations/0012 for why this exists separately from Domination's
// per-planet history.
import type { CrusadePlanet } from "../api/types";
import { computeHourlyAccruedRate } from "./planet-tracker-view-model";

// [atMs, imperial points, devastation points] - the summed pointsFor/pointsAgainst across the map.
export type ExpansionPointsSample = [atMs: number, imperial: number, devastation: number];

export interface ExpansionPointsTotals {
  imperial: number;
  devastation: number;
}

const WINDOW_MS = 60 * 60 * 1000;

export function sumExpansionPoints(planets: readonly CrusadePlanet[]): ExpansionPointsTotals {
  let imperial = 0;
  let devastation = 0;
  for (const planet of planets) {
    imperial += planet.pointsFor ?? 0;
    devastation += planet.pointsAgainst ?? 0;
  }
  return { imperial, devastation };
}

// Appends one sample and trims from the old end. Keeps the oldest sample that is at least an hour
// before the newest (so the stored window always spans a bit more than an hour once enough time has
// passed) and drops everything older than that. A sample at or before the newest stored time is
// ignored - the poller can't legitimately produce one, and out-of-order data would break
// interpolation.
export function appendExpansionPointsSample(
  samples: readonly ExpansionPointsSample[],
  nowMs: number,
  totals: ExpansionPointsTotals,
): ExpansionPointsSample[] {
  const last = samples[samples.length - 1];
  if (last && nowMs <= last[0]) return [...samples];
  const next: ExpansionPointsSample[] = [...samples, [nowMs, totals.imperial, totals.devastation]];
  let drop = 0;
  while (drop + 1 < next.length && next[drop + 1][0] <= nowMs - WINDOW_MS) drop++;
  return next.slice(drop);
}

// Tolerant of anything that isn't the stored shape (corrupt row, hand-edited data): bad input yields
// an empty history rather than an error, since the next poll rebuilds it from scratch.
export function parseExpansionPointsHistory(json: string | null | undefined): ExpansionPointsSample[] {
  if (!json) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const samples: ExpansionPointsSample[] = [];
  for (const item of parsed) {
    if (!Array.isArray(item) || item.length !== 3 || !item.every((n) => typeof n === "number" && Number.isFinite(n))) return [];
    samples.push([item[0], item[1], item[2]]);
  }
  return samples;
}

// Points gained per hour by each side: the live total now minus the total an hour ago (interpolated
// between samples), or, with less than an hour of history, the rate since the first sample scaled up
// to an hour - the same rule the Domination indicator uses (computeHourlyAccruedRate).
export function computeExpansionHourlyRate(
  samples: readonly ExpansionPointsSample[],
  currentTotals: ExpansionPointsTotals,
  nowMs: number,
): ExpansionPointsTotals {
  return {
    imperial: computeHourlyAccruedRate(
      samples.map(([atMs, imperial]) => ({ atMs, value: imperial })),
      currentTotals.imperial,
      nowMs,
    ),
    devastation: computeHourlyAccruedRate(
      samples.map(([atMs, , devastation]) => ({ atMs, value: devastation })),
      currentTotals.devastation,
      nowMs,
    ),
  };
}
