import thresholds from "../assets/xp-level-thresholds.json";
import { MAX_XP_LEVEL } from "../board/xp-gain";

// Cumulative XP at which each table level begins (src/assets/xp-level-thresholds.json, from the
// planner's xp.json). The game reports a character's total `xp` and its `xpLevel`; a character at
// xpLevel L has total XP in [thresholds[L - 1], thresholds[L]) - checked against real player data.
const TOTAL_XP_AT = thresholds as readonly number[];

export interface XpProgress {
  // XP earned since reaching the current level, and the XP the whole level takes - null for both
  // when the character is at the maximum level and there's no next level to progress toward.
  into: number | null;
  needed: number | null;
}

// Null when the level is outside the table (unknown), so callers show only what they have.
export function getXpProgress(xpLevel: number, xp: number): XpProgress | null {
  if (!Number.isInteger(xpLevel) || xpLevel < 1) return null;
  if (xpLevel >= MAX_XP_LEVEL) return { into: null, needed: null };
  const start = TOTAL_XP_AT[xpLevel - 1];
  const end = TOTAL_XP_AT[xpLevel];
  if (start === undefined || end === undefined) return null;
  return { into: Math.max(0, xp - start), needed: end - start };
}

// "1,200 / 5,500 to next", "Max level", or "" when progress is unknown.
export function formatXpProgress(progress: XpProgress | null | undefined): string {
  if (!progress) return "";
  if (progress.into === null || progress.needed === null) return "Max level";
  return `${progress.into.toLocaleString()} / ${progress.needed.toLocaleString()} to next`;
}
