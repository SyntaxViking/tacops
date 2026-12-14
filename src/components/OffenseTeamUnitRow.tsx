import { memo } from "react";
import { sortUnitIds, type UnitKind } from "../guild-war/offense-teams";
import { unitKey, type OffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import { OffenseTeamUnitTile } from "./OffenseTeamUnitTile";

// Row/column labels, in the same order as the serialized team tuple.
export const TEAM_SECTIONS: { index: 0 | 1 | 2 | 3; kind: UnitKind; label: string }[] = [
  { index: 0, kind: "character", label: "Core characters" },
  { index: 1, kind: "character", label: "Flex characters" },
  { index: 2, kind: "mow", label: "Core MoWs" },
  { index: 3, kind: "mow", label: "Flex MoWs" },
];

interface OffenseTeamUnitRowProps {
  kind: UnitKind;
  ids: string[];
  catalog: OffenseUnitCatalog;
  // Units to mark as already used (crossed out), e.g. this war's exhausted units.
  usedIds?: ReadonlySet<string>;
}

// One team slot's units as portrait tiles, strongest first.
export const OffenseTeamUnitRow = memo(function OffenseTeamUnitRow({ kind, ids, catalog, usedIds }: OffenseTeamUnitRowProps) {
  if (ids.length === 0) return <span className="text-neutral-400">-</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {sortUnitIds(ids, "power", catalog.sortInfoById).map((id) => (
        <OffenseTeamUnitTile
          key={id}
          unit={catalog.byKey.get(unitKey(kind, id))}
          fallbackId={id}
          size={36}
          used={usedIds?.has(id) ?? false}
        />
      ))}
    </div>
  );
});
