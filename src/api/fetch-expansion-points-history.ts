// Fetches the Expansion points history (worker/expansion-points-history.ts) for the "Points/hour"
// indicator. Best-effort like fetch-planet-history.ts: resolves to [] on any failure, which just
// leaves the indicator at its no-history value instead of breaking anything.
import { proxyWorkerGet, shouldUseProductionDataSource } from "./dev-data-source";
import type { ExpansionPointsSample } from "../crusade/expansion-points-history";

const TIMEOUT_MS = 20_000;
const PATH = "/api/expansion-points-history";

export async function fetchExpansionPointsHistory(): Promise<ExpansionPointsSample[]> {
  try {
    if (shouldUseProductionDataSource()) {
      return (await proxyWorkerGet<{ samples: ExpansionPointsSample[] }>(PATH, TIMEOUT_MS)).samples ?? [];
    }
    const res = await Promise.race([
      fetch(PATH),
      new Promise<Response>((_, reject) => {
        setTimeout(() => reject(new Error(`"${PATH}" timed out after ${TIMEOUT_MS / 1000}s`)), TIMEOUT_MS);
      }),
    ]);
    if (!res.ok) throw new Error(`"${PATH}" returned HTTP ${res.status}`);
    return ((await res.json()) as { samples: ExpansionPointsSample[] }).samples ?? [];
  } catch (error) {
    console.error("[fetchExpansionPointsHistory] failed", error);
    return [];
  }
}
