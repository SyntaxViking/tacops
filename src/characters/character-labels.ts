import { factionIconUrl } from "../factions/faction-icon";

// Display names for the ids used in character-data.json, taken from the game's English text
// (Traits/<id>_Name, UnitDetails/DamageProfile_Raw_<id>_Name, UnitDetails/Faction_<id>). The ids
// themselves are internal and often differ from what the game shows (TeleportStrike is "Deep
// Strike", Gauss is "Molecular"). offense-teams-filters.test.ts fails if a data refresh adds an id
// without a name here.

export const TRAIT_NAMES: Record<string, string> = {
  ActOfFaith: "Act of Faith",
  Ambush: "Ambush",
  BeastSlayer: "Beast Slayer",
  BigTarget: "Big Target",
  BlessingsOfKhorne: "Blessings of Khorne",
  Camouflage: "Camouflage",
  ContagionsOfNurgle: "Contagions of Nurgle",
  CrushingStrike: "Crushing Strike",
  Daemon: "Daemon",
  Explodes: "Explodes",
  FinalJustice: "Final Vengeance",
  Flying: "Flying",
  GetStuckIn: "Get Stuck In",
  Healer: "Healer",
  HeavyWeapon: "Heavy Weapon",
  IndirectFire: "Indirect Fire",
  Infiltrate: "Infiltrate",
  LetTheGalaxyBurn: "Let the Galaxy Burn",
  LivingMetal: "Living Metal",
  MartialKatah: "Martial Ka'tah",
  Mechanic: "Mechanic",
  Mechanical: "Mechanical",
  MkXGravis: "Mk X Gravis",
  Overwatch: "Overwatch",
  Parry: "Parry",
  PrioritisedEfficiency: "Prioritised Efficiency",
  Psyker: "Psyker",
  PutridExplosion: "Putrid Explosion",
  RangedSpecialist: "Ranged Specialist",
  RapidAssault: "Rapid Assault",
  Resilient: "Resilient",
  ShadowInTheWarp: "Shadow in the Warp",
  SuppressiveFire: "Suppressive Fire",
  Synapse: "Synapse",
  TeleportStrike: "Deep Strike",
  TerminatorArmour: "Terminator Armour",
  Terrifying: "Terrifying",
  ThrillSeekers: "Thrill Seekers",
  Unstoppable: "Unstoppable",
  Vehicle: "Vehicle",
  WeaverOfFate: "Weaver Of Fates",
};

export const DAMAGE_PROFILE_NAMES: Record<string, string> = {
  Bio: "Bio",
  Blast: "Blast",
  Bolter: "Bolter",
  Chain: "Chain",
  DirectDamage: "Direct",
  Energy: "Energy",
  Eviscerate: "Eviscerating",
  Flame: "Flame",
  Gauss: "Molecular",
  HeavyRound: "Heavy Round",
  Las: "Las",
  Melta: "Melta",
  Particle: "Particle",
  Physical: "Physical",
  Piercing: "Piercing",
  Plasma: "Plasma",
  Power: "Power",
  Projectile: "Projectile",
  Psychic: "Psychic",
  Pulse: "Pulse",
  Toxic: "Toxic",
};

export const FACTION_NAMES: Record<string, string> = {
  AdeptusAstartes: "Adeptus Astartes",
  AdeptusMechanicus: "Adeptus Mechanicus",
  Aeldari: "Aeldari",
  AstraMilitarum: "Astra Militarum",
  BlackLegion: "Black Legion",
  BlackTemplars: "Black Templars",
  BloodAngels: "Blood Angels",
  Custodes: "Adeptus Custodes",
  DarkAngels: "Dark Angels",
  DeathGuard: "Death Guard",
  EmperorsChildren: "Emperor's Children",
  Genestealers: "Genestealer Cults",
  LeaguesOfVotann: "Leagues of Votann",
  Necrons: "Necrons",
  Orks: "Orks",
  Sisterhood: "Adepta Sororitas",
  SpaceWolves: "Space Wolves",
  Tau: "T'au Empire",
  TheLostAndTheDamned: "The Lost and the Damned",
  ThousandSons: "Thousand Sons",
  Tyranids: "Tyranids",
  Ultramarines: "Ultramarines",
  WorldEaters: "World Eaters",
};

export const ALLIANCE_NAMES: Record<string, string> = {
  Imperial: "Imperial",
  Xenos: "Xenos",
  Chaos: "Chaos",
};

// Each falls back to the raw id so an id added by a data refresh still shows up, just unprettified.
export const traitName = (id: string): string => TRAIT_NAMES[id] ?? id;
export const damageProfileName = (id: string): string => DAMAGE_PROFILE_NAMES[id] ?? id;
export const factionName = (id: string): string => FACTION_NAMES[id] ?? id;
export const allianceName = (id: string): string => ALLIANCE_NAMES[id] ?? id;

// factionIconUrl only knows the Crusade factions (faction-side.test.ts ties that table to
// FACTION_SIDE), and The Lost and the Damned isn't one of them, so its icon lives here.
export function characterFactionIconUrl(faction: string): string | undefined {
  if (faction === "TheLostAndTheDamned") return new URL("../assets/factions/The Lost and the Damned.png", import.meta.url).href;
  return factionIconUrl(faction);
}

// A compact alliance emblem (the Chaos star, Imperial aquila, Xenos skull), unlike
// board/alliance-icon.ts's big empty expedition frames.
export function allianceBadgeUrl(alliance: string): string | undefined {
  const file = { Chaos: "badge_chaos.png", Imperial: "badge_imperial.png", Xenos: "badge_xenos.png" }[alliance];
  return file ? new URL(`../assets/alliances/${file}`, import.meta.url).href : undefined;
}
