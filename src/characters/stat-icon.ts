export type StatIcon = "health" | "damage" | "armor" | "critDamage" | "block" | "melee" | "ranged";

const STAT_ICON_FILE: Record<StatIcon, string> = {
  health: "health.webp",
  damage: "dmg.webp",
  armor: "armour.webp",
  critDamage: "crit_dmg.png",
  block: "block.png",
  melee: "melee.png",
  ranged: "ranged.png",
};

export function statIconUrl(icon: StatIcon): string {
  return new URL(`../assets/stats/${STAT_ICON_FILE[icon]}`, import.meta.url).href;
}
