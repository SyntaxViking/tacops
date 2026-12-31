import { MAX_XP_LEVEL, type XpCapMode } from "../board/xp-gain";

interface XpCapModeToggleProps {
  value: XpCapMode;
  onChange: (value: XpCapMode) => void;
}

// Operations-tab option: whether a unit counts as XP-capped (and is avoided when picking teams)
// once it reaches its own rarity's level cap, or only at the maximum level.
export function XpCapModeToggle({ value, onChange }: XpCapModeToggleProps) {
  return (
    <label
      className="mt-2 flex items-center gap-2 text-left text-sm"
      title="Units used to stop earning XP at their rarity's level cap. If they now keep earning XP until the maximum level, turn this on."
    >
      <input type="checkbox" checked={value === "maxLevel"} onChange={(e) => onChange(e.target.checked ? "maxLevel" : "rarity")} />
      Only consider a unit XP-capped at level {MAX_XP_LEVEL}
    </label>
  );
}
