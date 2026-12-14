import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { rarityIconUrlForCap } from "../guild-war/guild-war-lineup-view-model";
import {
  buildIntel,
  loadStoredIntel,
  mergeIntel,
  parseIntel,
  positionKey,
  storeIntel,
  type GuildWarIntel,
} from "../guild-war/guild-war-intel";
import { saveJsonFile } from "../api/save-json-file";
import { GuildWarMapGrid } from "./GuildWarMapGrid";
import { GuildWarSiteDetail } from "./GuildWarSiteDetail";
import type { ViewMode } from "./ViewModeToggle";
import { buildOffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import type { SavedOffenseTeam } from "../guild-war/offense-teams";
import type { GuildWarBattlefield, GuildWarData, GuildWarLineup, GuildWarSite, RawUnit } from "../api/types";

type Side = "attack" | "defense";

const SIDES: { value: Side; label: string }[] = [
  { value: "attack", label: "Attack" },
  { value: "defense", label: "Defense" },
];

type View = "lineups" | "maps";

const VIEWS: { value: View; label: string }[] = [
  { value: "lineups", label: "Lineups" },
  { value: "maps", label: "All maps" },
];

const BUTTON_CLASS =
  "rounded border border-black/20 px-2 py-0.5 text-sm text-neutral-600 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-default disabled:opacity-60 dark:border-white/20 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white";

interface GuildWarTabProps {
  guildWar: GuildWarData;
  // For the offense teams shown when looking at an enemy site (attack side).
  heroes: RawUnit[];
  machinesOfWar: RawUnit[];
  // The saved offense teams, or null while they haven't loaded.
  offenseTeams: SavedOffenseTeam[] | null;
  // The app-wide Table/Cards toggle, applied to the offense teams under a site.
  viewMode: ViewMode;
}

// One lineup's row - its rarity cap icon (scaled down to dot size) on the left, then a character
// circle per unit: red for one still standing, a dark gray for one already defeated (either
// individually, via its own persisted remainingHp, or because its whole lineup was wiped - see
// guild-war-extraction.ts).
function LineupRow({ lineup, lineupIndex, rarityCap }: { lineup: GuildWarLineup; lineupIndex: number; rarityCap?: string }) {
  const iconUrl = rarityCap !== undefined ? rarityIconUrlForCap(rarityCap) : null;
  return (
    <div className="flex items-center justify-center gap-0.5">
      {iconUrl && <img src={iconUrl} title={`${rarityCap} cap`} className="h-2.5 w-2.5" />}
      {lineup.characters.map((character, i) => (
        <span
          key={`${lineupIndex}-${i}-${character.unitId}`}
          title={character.unitId}
          className={`h-2.5 w-2.5 rounded-full ${character.defeated ? "bg-neutral-800 dark:bg-neutral-950" : "bg-red-600"}`}
        />
      ))}
    </div>
  );
}

function SiteCell({ site, imported, onSelect }: { site: GuildWarSite; imported: boolean; onSelect: () => void }) {
  return (
    <div
      onClick={onSelect}
      className={`flex cursor-pointer flex-col gap-1 rounded-lg border bg-white p-2 text-center text-xs shadow-sm transition hover:shadow-md dark:bg-neutral-900/40 ${
        imported ? "border-dashed border-amber-500" : "border-black/10 hover:border-black/30 dark:border-white/15 dark:hover:border-white/30"
      }`}
    >
      <div>
        {site.zoneType ?? "(hidden)"}
        {imported && " · imported"}
      </div>
      {site.players && (
        <div className="grid grid-cols-2 gap-x-2">
          {site.players.map((player, playerIndex) => (
            <div key={playerIndex} className="flex flex-col gap-1">
              {player.lineups.map((lineup, lineupIndex) => (
                <LineupRow key={lineupIndex} lineup={lineup} lineupIndex={lineupIndex} rarityCap={site.rarityCaps?.[lineupIndex]} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BattlefieldGrid({
  battlefield,
  importedPositions,
  onSelectSite,
}: {
  battlefield: GuildWarBattlefield;
  importedPositions: ReadonlySet<string>;
  onSelectSite: (row: number, column: number) => void;
}) {
  // Row 0 is the front line - rendered at the bottom of the grid to match the game's own window.
  const rowsBottomToTop = battlefield.map((sites, row) => ({ sites, row })).reverse();

  return (
    <div className="flex flex-col gap-2">
      {rowsBottomToTop.map(({ sites, row }) => (
        <div key={row} className="grid grid-cols-3 gap-2">
          {sites.map((site, column) => (
            <SiteCell
              key={site.zoneId}
              site={site}
              imported={importedPositions.has(positionKey(row, column))}
              onSelect={() => onSelectSite(row, column)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function GuildWarTab({ guildWar, heroes, machinesOfWar, offenseTeams, viewMode }: GuildWarTabProps) {
  const catalog = useMemo(() => buildOffenseUnitCatalog(heroes, machinesOfWar), [heroes, machinesOfWar]);
  const exhaustedUnitIds = useMemo(() => new Set(guildWar.exhaustedUnitIds), [guildWar.exhaustedUnitIds]);
  const [side, setSide] = useState<Side>("attack");
  const [view, setView] = useState<View>("lineups");
  // A grid position rather than the site itself, so an open site follows data updates.
  const [selected, setSelected] = useState<{ row: number; column: number } | null>(null);
  const [intel, setIntel] = useState<GuildWarIntel | null>(loadStoredIntel);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const viewArea = useRef<HTMLDivElement>(null);

  // Imported maps are of the enemy, so they only ever apply to the attack side.
  const merged = mergeIntel(guildWar[side], side === "attack" ? intel : null);
  const { battlefield, importedPositions } = merged;
  const exportable = side === "attack" && battlefield ? buildIntel(battlefield) : null;

  function updateIntel(next: GuildWarIntel | null) {
    setIntel(next);
    storeIntel(next);
    setImportError(null);
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      updateIntel(parseIntel(await file.text()));
    } catch (error) {
      setImportError(error instanceof Error ? error.message : String(error));
    } finally {
      input.value = ""; // so picking the same file again still fires a change
    }
  }

  async function exportFile() {
    if (!exportable) return;
    try {
      await saveJsonFile(JSON.stringify(exportable, null, 2), `tacops-guild-war-maps-${exportable.exportedAt.slice(0, 10)}.json`);
    } catch (error) {
      setImportError(`Export failed: ${error}`);
    }
  }

  const selectedSite = selected ? battlefield?.[selected.row]?.[selected.column] : undefined;
  if (selected && selectedSite) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 text-left">
        {importedPositions.has(positionKey(selected.row, selected.column)) && (
          <p className="text-sm text-amber-700 dark:text-amber-400">
            From imported maps - the game isn't showing this site right now, so these lineups may be out of date.
          </p>
        )}
        <GuildWarSiteDetail
          key={positionKey(selected.row, selected.column)}
          site={selectedSite}
          onBack={() => setSelected(null)}
          offense={side === "attack" ? { teams: offenseTeams, catalog, exhaustedUnitIds, viewMode } : undefined}
        />
      </div>
    );
  }

  function chooseView(next: View) {
    setView(next);
    // The maps are sized to fill the screen, so bring them to the top of it.
    if (next === "maps") requestAnimationFrame(() => viewArea.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 text-left">
      <div className="mt-2 flex justify-center gap-4">
        {SIDES.map((s) => (
          <label key={s.value} className="flex cursor-pointer items-center gap-1">
            <input type="radio" name="guildWarSide" checked={side === s.value} onChange={() => setSide(s.value)} />
            {s.label}
          </label>
        ))}
      </div>
      <div className="flex justify-center gap-4">
        {VIEWS.map((v) => (
          <label key={v.value} className="flex cursor-pointer items-center gap-1">
            <input type="radio" name="guildWarView" checked={view === v.value} onChange={() => chooseView(v.value)} />
            {v.label}
          </label>
        ))}
      </div>
      {side === "attack" && (
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={exportFile} disabled={!exportable || exportable.sites.length === 0} className={BUTTON_CLASS}>
            Export enemy maps
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className={BUTTON_CLASS}>
            Import enemy maps
          </button>
          {intel && (
            <button type="button" onClick={() => updateIntel(null)} className={BUTTON_CLASS}>
              Clear imported
            </button>
          )}
          <input ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} className="hidden" />
        </div>
      )}
      {importError && <p className="text-center text-sm text-red-600 dark:text-red-400">{importError}</p>}
      {merged.mismatchedPositions > 0 && (
        <p className="text-center text-sm text-amber-700 dark:text-amber-400">
          The imported maps don't match this battlefield ({merged.mismatchedPositions} site(s) differ), so they aren't shown. They're
          probably from another war.
        </p>
      )}
      <div ref={viewArea} className="py-1">
        {!battlefield ? (
          <p className="text-center text-sm text-neutral-500 dark:text-neutral-400">No active guild war right now.</p>
        ) : view === "maps" ? (
          <GuildWarMapGrid
            battlefield={battlefield}
            importedPositions={importedPositions}
            onSelectSite={(row, column) => setSelected({ row, column })}
          />
        ) : (
          <BattlefieldGrid
            battlefield={battlefield}
            importedPositions={importedPositions}
            onSelectSite={(row, column) => setSelected({ row, column })}
          />
        )}
      </div>
    </div>
  );
}
