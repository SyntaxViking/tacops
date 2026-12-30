// D1 glue for the Expansion points history (see migrations/0012 and
// src/crusade/expansion-points-history.ts for the data shape and trimming rule). Written by the
// poller each cycle while the phase is CRUSADE; read by GET /api/expansion-points-history.
import type { CrusadePlanet } from "../src/api/types";
import {
  appendExpansionPointsSample,
  parseExpansionPointsHistory,
  sumExpansionPoints,
  type ExpansionPointsSample,
} from "../src/crusade/expansion-points-history";

interface HistoryRow {
  data: string;
}

export async function getExpansionPointsHistory(db: D1Database): Promise<ExpansionPointsSample[]> {
  const row = await db.prepare("SELECT data FROM expansion_points_history WHERE id = 1").first<HistoryRow>();
  return parseExpansionPointsHistory(row?.data);
}

// The upsert for this cycle: reads the stored array, appends the current map-wide totals, trims.
// Rejects if the table doesn't exist yet (migration 0012 not applied) - the poller treats that as
// non-fatal, see worker/poller.ts.
export async function buildExpansionPointsUpsertStatement(
  db: D1Database,
  planets: readonly CrusadePlanet[],
  nowMs: number,
): Promise<D1PreparedStatement> {
  const existing = await getExpansionPointsHistory(db);
  const next = appendExpansionPointsSample(existing, nowMs, sumExpansionPoints(planets));
  return db
    .prepare(
      "INSERT INTO expansion_points_history (id, data, updated_at) VALUES (1, ?, ?) " +
        "ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
    )
    .bind(JSON.stringify(next), nowMs);
}
