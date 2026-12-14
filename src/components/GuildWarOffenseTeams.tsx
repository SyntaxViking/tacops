import { useMemo, useState } from "react";
import { displayTeamName, orderTeamsForAttack, type SavedOffenseTeam, type TeamSortMode } from "../guild-war/offense-teams";
import { loadTeamSortMode, storeTeamSortMode } from "../guild-war/offense-teams-prefs";
import type { OffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import { GuildWarUnitFlow } from "./GuildWarUnitFlow";
import { OffenseTeamUnitRow, TEAM_SECTIONS } from "./OffenseTeamUnitRow";
import type { ViewMode } from "./ViewModeToggle";

const TEAM_SORTS: { value: TeamSortMode; label: string }[] = [
  { value: "power", label: "Total power" },
  { value: "name", label: "Name" },
];

export interface GuildWarOffenseTeamsData {
  // The saved offense teams, or null while they haven't loaded (or couldn't).
  teams: SavedOffenseTeam[] | null;
  catalog: OffenseUnitCatalog;
  // Everything already attacked with this war - those units can't be used again.
  exhaustedUnitIds: ReadonlySet<string>;
  // The app-wide Table/Cards toggle (App.tsx).
  viewMode: ViewMode;
}

// The player's offense teams for picking an attack (followed by every owned character and machine
// of war, with this war's used ones grayed out): the usable ones first, then (grayed out) any
// team with a core character or core machine of war that's already been used this war. Shares its
// sort choice with the Offense Teams tab.
export function GuildWarOffenseTeams({ teams, catalog, exhaustedUnitIds, viewMode }: GuildWarOffenseTeamsData) {
  const [sortMode, setSortMode] = useState<TeamSortMode>(loadTeamSortMode);
  const ordered = useMemo(
    () => (teams ? orderTeamsForAttack(teams, sortMode, catalog.powerById, exhaustedUnitIds) : []),
    [teams, sortMode, catalog, exhaustedUnitIds],
  );

  function chooseSortMode(mode: TeamSortMode) {
    setSortMode(mode);
    storeTeamSortMode(mode);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-neutral-600 dark:text-neutral-400">Offense teams</h3>

        {teams === null ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Your offense teams haven't loaded.</p>
        ) : teams.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">No offense teams yet - build some in the Offense Teams tab.</p>
        ) : (
          <>
            {teams.length > 1 && (
              <div className="flex items-center gap-4">
                <span className="text-sm text-neutral-500 dark:text-neutral-400">Sort teams by</span>
                {TEAM_SORTS.map((s) => (
                  <label key={s.value} className="flex cursor-pointer items-center gap-1">
                    <input type="radio" name="guildWarTeamSort" checked={sortMode === s.value} onChange={() => chooseSortMode(s.value)} />
                    {s.label}
                  </label>
                ))}
              </div>
            )}
            {viewMode === "table" ? (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-black/20 text-left dark:border-white/20">
                    <th className="p-2">Name</th>
                    {TEAM_SECTIONS.map((section) => (
                      <th key={section.index} className="p-2">
                        {section.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ordered.map(({ saved, index, available }) => (
                    <tr
                      key={index}
                      className={`border-b border-black/10 align-top dark:border-white/10 ${
                        available ? "" : "bg-neutral-100 opacity-60 grayscale dark:bg-neutral-800"
                      }`}
                    >
                      <td className="p-2">
                        <div className="font-semibold">{displayTeamName(saved.name)}</div>
                        {!available && <div className="text-xs text-red-700 dark:text-red-400">Unavailable - a core unit was already used</div>}
                      </td>
                      {TEAM_SECTIONS.map((section) => (
                        <td key={section.index} className="p-2">
                          <OffenseTeamUnitRow kind={section.kind} ids={saved.team[section.index]} catalog={catalog} usedIds={exhaustedUnitIds} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {ordered.map(({ saved, index, available }) => (
                  <div
                    key={index}
                    className={`flex flex-col gap-2 rounded border p-3 ${
                      available ? "border-black/20 dark:border-white/20" : "border-black/10 bg-neutral-100 opacity-60 grayscale dark:border-white/10 dark:bg-neutral-800"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{displayTeamName(saved.name)}</span>
                      {!available && <span className="text-xs text-red-700 dark:text-red-400">Unavailable - a core unit was already used</span>}
                    </div>
                    {TEAM_SECTIONS.map((section) => (
                      <div key={section.index} className="flex flex-col gap-1">
                        <span className="text-xs text-neutral-500 dark:text-neutral-400">{section.label}</span>
                        <OffenseTeamUnitRow kind={section.kind} ids={saved.team[section.index]} catalog={catalog} usedIds={exhaustedUnitIds} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <GuildWarUnitFlow title="Characters" units={catalog.characters} catalog={catalog} exhaustedUnitIds={exhaustedUnitIds} />
      <GuildWarUnitFlow title="Machines of War" units={catalog.mows} catalog={catalog} exhaustedUnitIds={exhaustedUnitIds} />
    </div>
  );
}
