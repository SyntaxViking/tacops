-- Migration number: 0011

-- Guild War offense teams (the Offense Teams tab): a JSON array of { name, team } where team is
-- [coreCharacterIds, flexCharacterIds, coreMowIds, flexMowIds]. Sanitized and capped at 20 teams by
-- parseOffenseTeams (src/guild-war/offense-teams.ts) on every write. Same write gating as the other
-- preference columns (secret_hash must match).
ALTER TABLE user_preferences ADD COLUMN offense_teams TEXT NOT NULL DEFAULT '[]';
