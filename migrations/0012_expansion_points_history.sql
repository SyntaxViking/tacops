-- Migration number: 0012

-- Map-wide points history for the Expansion (CRUSADE) phase, powering the "Points/hour" indicator in
-- the top-right corner. Domination records per-planet history (planet_history_buckets) from each
-- planet's capture thresholds, which Expansion planets don't have - so Expansion had no history at
-- all and the indicator sat at +0 / +0.
--
-- Exactly one row (id = 1). `data` is a JSON array of [atMs, imperialPoints, devastationPoints]
-- tuples - the summed pointsFor/pointsAgainst across every planet, appended by the poller on its
-- ~5-minute crusade-refresh cadence while the phase is CRUSADE. Trimmed on every append to the most
-- recent samples, such that the oldest one is a little more than an hour before the newest (see
-- src/crusade/expansion-points-history.ts's appendExpansionPointsSample). ~13 tuples at most, so the
-- write is one tiny row per cycle.
CREATE TABLE expansion_points_history (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  data TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER
);

INSERT INTO expansion_points_history (id, data, updated_at) VALUES (1, '[]', NULL);
