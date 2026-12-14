import { proxyWorkerPost, shouldUseProductionDataSource } from "./dev-data-source";
import { sha256Hex } from "./sha256";
import { capStarredPlanets } from "../crusade/starred-planets";
import { parseOffenseTeams, type SavedOffenseTeam } from "../guild-war/offense-teams";

const TIMEOUT_MS = 20_000;

export interface UserPreferences {
  favoritedCharacters: string[];
  favoritedPlanets: string[];
  antiFavoritedCharacters: string[];
  offenseTeams: SavedOffenseTeam[];
}

export async function fetchUserPreferences(userId: string): Promise<UserPreferences> {
  const userHash = await sha256Hex(userId);
  const preferences = shouldUseProductionDataSource()
    ? await proxyWorkerPost<UserPreferences>("/api/preferences/get", { userHash }, TIMEOUT_MS)
    : await (async () => {
        const response = await fetch("/api/preferences/get", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userHash }),
        });
        if (!response.ok) throw new Error(`fetchUserPreferences failed: ${response.status}`);
        return (await response.json()) as UserPreferences;
      })();
  // A saved list may predate the star cap - silently keep only the first ten as it's read.
  return {
    ...preferences,
    favoritedPlanets: capStarredPlanets(preferences.favoritedPlanets),
    // Sanitized again here (and absent from an older Worker's response).
    offenseTeams: parseOffenseTeams(preferences.offenseTeams),
  };
}

// Only the SHA-256 of userId and clientSecret ever leave the browser here, matching
// track-usage.ts's privacy posture - the backend never sees raw credentials.
async function setFavoritedIds(path: string, userId: string, clientSecret: string, ids: string[]): Promise<void> {
  const [userHash, secretHash] = await Promise.all([sha256Hex(userId), sha256Hex(clientSecret)]);
  if (shouldUseProductionDataSource()) {
    await proxyWorkerPost(path, { userHash, secretHash, ids }, TIMEOUT_MS);
    return;
  }
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userHash, secretHash, ids }),
  });
  if (!response.ok) throw new Error(`${path} failed: ${response.status}`);
}

export function setFavoritedCharacters(userId: string, clientSecret: string, ids: string[]): Promise<void> {
  return setFavoritedIds("/api/preferences/favorited-characters", userId, clientSecret, ids);
}

export function setFavoritedPlanets(userId: string, clientSecret: string, ids: string[]): Promise<void> {
  return setFavoritedIds("/api/preferences/favorited-planets", userId, clientSecret, ids);
}

export function setAntiFavoritedCharacters(userId: string, clientSecret: string, ids: string[]): Promise<void> {
  return setFavoritedIds("/api/preferences/anti-favorited-characters", userId, clientSecret, ids);
}

// Replaces the account's whole offense team list. Rejects (throws) on failure so the caller can tell
// the user - unlike the favorites, losing a team someone spent time building shouldn't be silent.
export async function setOffenseTeams(userId: string, clientSecret: string, teams: SavedOffenseTeam[]): Promise<void> {
  const path = "/api/preferences/offense-teams";
  const [userHash, secretHash] = await Promise.all([sha256Hex(userId), sha256Hex(clientSecret)]);
  if (shouldUseProductionDataSource()) {
    await proxyWorkerPost(path, { userHash, secretHash, teams }, TIMEOUT_MS);
    return;
  }
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userHash, secretHash, teams }),
  });
  if (!response.ok) throw new Error(`${path} failed: ${response.status}`);
}
