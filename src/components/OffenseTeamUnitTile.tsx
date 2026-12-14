import { memo } from "react";
import type { OffenseUnit } from "../guild-war/offense-teams-view-model";

interface OffenseTeamUnitTileProps {
  // Undefined for a unit that's in a saved team but no longer in the roster (or isn't recognized
  // by the bundled data) - shown as its raw id so the team still reads sensibly.
  unit: OffenseUnit | undefined;
  fallbackId: string;
  // Pixel size of the round portrait.
  size?: number;
  // How many saved teams already contain this unit; the badge is hidden at 0/undefined.
  count?: number;
  dimmed?: boolean;
  // Already used this war: dimmed with a red cross over it.
  used?: boolean;
}

// Memoized, and deliberately free of CSS filters: the team builder shows well over a hundred of
// these at once, and a filter per image makes each one its own compositing layer (very slow to
// reorder/repaint in WebKit). The rarity highlight is a plain box-shadow ring instead.
export const OffenseTeamUnitTile = memo(function OffenseTeamUnitTile({
  unit,
  fallbackId,
  size = 48,
  count,
  dimmed = false,
  used = false,
}: OffenseTeamUnitTileProps) {
  const title = (unit?.name ?? fallbackId) + (used ? " (already used)" : "");
  return (
    <span
      className={`relative inline-block shrink-0 select-none [-webkit-touch-callout:none] ${dimmed || used ? "opacity-40" : ""}`}
      style={{ width: size, height: size }}
      title={title}
    >
      {unit ? (
        <img
          src={unit.portraitUrl}
          alt={title}
          draggable={false}
          loading="lazy"
          decoding="async"
          // Only a used tile gets a (plain, cheap) grayscale filter and loses its rarity ring; the
          // ~100 other tiles on screen stay filter-free, which is what keeps the builder fast.
          className={`block h-full w-full rounded-full object-contain ${used ? "grayscale" : ""}`}
          style={used ? undefined : { boxShadow: unit.haloShadow }}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border border-dashed border-neutral-400 p-0.5 text-center text-[9px] leading-tight break-all text-neutral-500">
          {fallbackId}
        </span>
      )}
      {used && (
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-2xl leading-none font-bold text-red-600">
          ✕
        </span>
      )}
      {count !== undefined && count > 0 && (
        <span className="absolute -right-1 -bottom-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-800 px-1 text-[10px] leading-none font-bold text-white dark:bg-neutral-100 dark:text-neutral-900">
          {count}
        </span>
      )}
    </span>
  );
});
