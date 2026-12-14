import { memo, useMemo } from "react";
import { sortUnitIds } from "../guild-war/offense-teams";
import type { OffenseUnit, OffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import { OffenseTeamUnitTile } from "./OffenseTeamUnitTile";

interface GuildWarUnitFlowProps {
  title: string;
  units: OffenseUnit[];
  catalog: OffenseUnitCatalog;
  // Already attacked with this war; shown grayed out and crossed.
  exhaustedUnitIds: ReadonlySet<string>;
}

// Every unit the player owns of one kind (strongest first), with the ones already used this war
// grayed out. Read-only - it's a reference for what's still available, not a picker.
export const GuildWarUnitFlow = memo(function GuildWarUnitFlow({ title, units, catalog, exhaustedUnitIds }: GuildWarUnitFlowProps) {
  const ordered = useMemo(() => sortUnitIds(units.map((u) => u.id), "power", catalog.sortInfoById), [units, catalog]);
  const byId = useMemo(() => new Map(units.map((u) => [u.id, u])), [units]);
  const usedCount = units.filter((u) => exhaustedUnitIds.has(u.id)).length;

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
        {title} ({units.length - usedCount} of {units.length} available)
      </h3>
      {units.length === 0 ? (
        <p className="text-sm text-neutral-500 dark:text-neutral-400">None found.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {ordered.map((id) => (
            <OffenseTeamUnitTile key={id} unit={byId.get(id)} fallbackId={id} used={exhaustedUnitIds.has(id)} />
          ))}
        </div>
      )}
    </section>
  );
});
