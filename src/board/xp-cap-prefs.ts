import type { XpCapMode } from "./xp-gain";

// The Operations tab's "only treat units as XP-capped at the maximum level" choice, kept in this
// browser's localStorage so it sticks across reloads (best-effort: storage may be unavailable, in
// which case it just behaves as the default). Defaults to the original per-rarity cap.
const XP_CAP_MODE_STORAGE_KEY = "tacops.xpCapMode";

export const DEFAULT_XP_CAP_MODE: XpCapMode = "rarity";

export function parseXpCapMode(stored: string | null): XpCapMode {
  return stored === "maxLevel" ? "maxLevel" : DEFAULT_XP_CAP_MODE;
}

export function loadXpCapMode(): XpCapMode {
  try {
    return parseXpCapMode(localStorage.getItem(XP_CAP_MODE_STORAGE_KEY));
  } catch {
    return DEFAULT_XP_CAP_MODE;
  }
}

export function storeXpCapMode(mode: XpCapMode): void {
  try {
    localStorage.setItem(XP_CAP_MODE_STORAGE_KEY, mode);
  } catch {
    // A per-viewer convenience only.
  }
}
