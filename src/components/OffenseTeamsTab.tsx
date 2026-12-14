import { memo, useCallback, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  MAX_OFFENSE_TEAMS,
  buildTeamsExport,
  displayTeamName,
  mergeImportedTeams,
  parseTeamsImport,
  sortTeams,
  type SavedOffenseTeam,
  type TeamSortMode,
} from "../guild-war/offense-teams";
import { buildOffenseUnitCatalog, type OffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import { loadTeamSortMode, storeTeamSortMode } from "../guild-war/offense-teams-prefs";
import { saveJsonFile } from "../api/save-json-file";
import type { RawUnit } from "../api/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { OffenseTeamEditorDialog } from "./OffenseTeamEditorDialog";
import { OffenseTeamUnitRow, TEAM_SECTIONS } from "./OffenseTeamUnitRow";
import { PencilIcon, TrashIcon } from "./TeamIcons";
import type { ViewMode } from "./ViewModeToggle";

const TEAM_SORTS: { value: TeamSortMode; label: string }[] = [
  { value: "power", label: "Total power" },
  { value: "name", label: "Name" },
];

const BUTTON_CLASS =
  "rounded border border-black/20 px-2 py-0.5 text-sm text-neutral-600 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:cursor-default disabled:opacity-60 dark:border-white/20 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white";

const ICON_BUTTON_CLASS =
  "rounded border border-black/20 p-1 text-neutral-600 outline-none transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:border-white/20 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white";

// "loading" until the account's saved teams have come back from the server; "error" if they
// couldn't be loaded. Editing is disabled in both: saving a list that never loaded would overwrite
// the saved one with a partial copy.
export type OffenseTeamsStatus = "loading" | "ready" | "error";

interface OffenseTeamsTabProps {
  heroes: RawUnit[];
  machinesOfWar: RawUnit[];
  teams: SavedOffenseTeam[];
  status: OffenseTeamsStatus;
  // Called with the complete new list; the owner saves it to the account.
  onTeamsChange: (teams: SavedOffenseTeam[]) => void;
  onRetryLoad: () => void;
  // The app-wide Table/Cards toggle (App.tsx), same as the other tabs.
  viewMode: ViewMode;
}

function TeamActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex gap-1">
      <button type="button" onClick={onEdit} className={ICON_BUTTON_CLASS} title="Edit team" aria-label={`Edit ${name}`}>
        <PencilIcon />
      </button>
      <button type="button" onClick={onDelete} className={ICON_BUTTON_CLASS} title="Delete team" aria-label={`Delete ${name}`}>
        <TrashIcon />
      </button>
    </div>
  );
}

interface TeamEntryProps {
  index: number;
  saved: SavedOffenseTeam;
  catalog: OffenseUnitCatalog;
  onEdit: (index: number) => void;
  onDelete: (index: number) => void;
}

// Memoized, so re-sorting only moves the existing rows/cards instead of re-rendering every tile.
const TeamRow = memo(function TeamRow({ index, saved, catalog, onEdit, onDelete }: TeamEntryProps) {
  const name = displayTeamName(saved.name);
  return (
    <tr className="border-b border-black/10 align-top dark:border-white/10">
      <td className="p-2 font-semibold">{name}</td>
      {TEAM_SECTIONS.map((section) => (
        <td key={section.index} className="p-2">
          <OffenseTeamUnitRow kind={section.kind} ids={saved.team[section.index]} catalog={catalog} />
        </td>
      ))}
      <td className="p-2">
        <TeamActions name={name} onEdit={() => onEdit(index)} onDelete={() => onDelete(index)} />
      </td>
    </tr>
  );
});

const TeamCard = memo(function TeamCard({ index, saved, catalog, onEdit, onDelete, order }: TeamEntryProps & { order: number }) {
  const name = displayTeamName(saved.name);
  return (
    <div className="flex flex-col gap-2 rounded border border-black/20 p-3 dark:border-white/20" style={{ order }}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{name}</span>
        <TeamActions name={name} onEdit={() => onEdit(index)} onDelete={() => onDelete(index)} />
      </div>
      {TEAM_SECTIONS.map((section) => (
        <div key={section.index} className="flex flex-col gap-1">
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{section.label}</span>
          <OffenseTeamUnitRow kind={section.kind} ids={saved.team[section.index]} catalog={catalog} />
        </div>
      ))}
    </div>
  );
});

export function OffenseTeamsTab({ heroes, machinesOfWar, teams, status, onTeamsChange, onRetryLoad, viewMode }: OffenseTeamsTabProps) {
  const [sortMode, setSortMode] = useState<TeamSortMode>(loadTeamSortMode);
  // null = closed; index null = adding a new team, a number = editing that stored team.
  const [editor, setEditor] = useState<{ index: number | null } | null>(null);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  const catalog = useMemo(() => buildOffenseUnitCatalog(heroes, machinesOfWar), [heroes, machinesOfWar]);
  const sortedTeams = useMemo(() => sortTeams(teams, sortMode, catalog.powerById), [teams, sortMode, catalog]);
  const hasRoster = catalog.characters.length > 0 || catalog.mows.length > 0;
  const atLimit = teams.length >= MAX_OFFENSE_TEAMS;
  // Position of each stored team in the chosen sort, for the cards (which are sorted with CSS
  // `order` so a sort change doesn't move their DOM nodes).
  const cardOrder = useMemo(() => new Map(sortedTeams.map(({ index }, rank) => [index, rank])), [sortedTeams]);
  const editTeam = useCallback((index: number) => setEditor({ index }), []);
  const askDeleteTeam = useCallback((index: number) => setDeleteIndex(index), []);


  const [notice, setNotice] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const ready = status === "ready";

  function updateTeams(next: SavedOffenseTeam[]) {
    setNotice(null);
    onTeamsChange(next);
  }

  async function exportFile() {
    try {
      const date = new Date().toISOString().slice(0, 10);
      await saveJsonFile(JSON.stringify(buildTeamsExport(teams), null, 2), `tacops-offense-teams-${date}.json`);
    } catch (error) {
      setNotice({ kind: "error", text: `Export failed: ${error}` });
    }
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const { teams: imported, invalid } = parseTeamsImport(await file.text());
      const merged = mergeImportedTeams(teams, imported);
      if (merged.added > 0) onTeamsChange(merged.teams);
      const skipped = [
        merged.skippedDuplicates > 0 && `${merged.skippedDuplicates} already saved`,
        invalid > 0 && `${invalid} invalid`,
        merged.skippedOverLimit > 0 && `${merged.skippedOverLimit} over the ${MAX_OFFENSE_TEAMS}-team limit`,
      ].filter(Boolean);
      setNotice({
        kind: merged.added > 0 ? "info" : "error",
        text: `Imported ${merged.added} team${merged.added === 1 ? "" : "s"}${skipped.length > 0 ? ` (skipped: ${skipped.join(", ")})` : ""}.`,
      });
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      input.value = ""; // so picking the same file again still fires a change
    }
  }

  function chooseSortMode(mode: TeamSortMode) {
    setSortMode(mode);
    storeTeamSortMode(mode);
  }

  function saveTeam(saved: SavedOffenseTeam) {
    if (!editor) return;
    if (editor.index === null) {
      if (!atLimit) updateTeams([...teams, saved]);
    } else {
      updateTeams(teams.map((existing, i) => (i === editor.index ? saved : existing)));
    }
    setEditor(null);
  }

  function confirmDelete() {
    if (deleteIndex !== null) updateTeams(teams.filter((_, i) => i !== deleteIndex));
    setDeleteIndex(null);
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 text-left">
      <p className="mt-2 text-center text-lg font-semibold">
        {teams.length}/{MAX_OFFENSE_TEAMS} Teams
      </p>

      <div className="flex flex-col items-center gap-1">
        <button type="button" disabled={atLimit || !hasRoster || !ready} onClick={() => setEditor({ index: null })} className={BUTTON_CLASS}>
          Add team
        </button>
        {!hasRoster && <p className="text-sm text-neutral-500 dark:text-neutral-400">Load your player data to build teams.</p>}
        {hasRoster && status === "loading" && <p className="text-sm text-neutral-500 dark:text-neutral-400">Loading your saved teams...</p>}
        {hasRoster && status === "error" && (
          <p className="text-sm text-red-600 dark:text-red-400">
            Couldn't load your saved teams, so editing is turned off to avoid overwriting them.{" "}
            <button type="button" onClick={onRetryLoad} className="underline">
              Try again
            </button>
          </p>
        )}
        {hasRoster && ready && atLimit && <p className="text-sm text-neutral-500 dark:text-neutral-400">You've reached the limit of {MAX_OFFENSE_TEAMS} teams.</p>}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={exportFile} disabled={teams.length === 0} className={BUTTON_CLASS}>
          Export teams
        </button>
        <button type="button" onClick={() => fileInput.current?.click()} disabled={!ready} className={BUTTON_CLASS}>
          Import teams
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={importFile} className="hidden" />
      </div>
      {notice && (
        <p className={`text-center text-sm ${notice.kind === "error" ? "text-red-600 dark:text-red-400" : "text-neutral-600 dark:text-neutral-300"}`}>
          {notice.text}
        </p>
      )}

      {teams.length > 1 && (
        <div className="flex items-center justify-center gap-4">
          <span className="text-sm text-neutral-500 dark:text-neutral-400">Sort teams by</span>
          {TEAM_SORTS.map((s) => (
            <label key={s.value} className="flex cursor-pointer items-center gap-1">
              <input type="radio" name="offenseTeamSort" checked={sortMode === s.value} onChange={() => chooseSortMode(s.value)} />
              {s.label}
            </label>
          ))}
        </div>
      )}

      {teams.length === 0 ? (
        <p className="text-center text-sm text-neutral-500 dark:text-neutral-400">No teams yet.</p>
      ) : (
        viewMode === "table" ? (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/20 text-left dark:border-white/20">
                <th className="p-2">Name</th>
                {TEAM_SECTIONS.map((section) => (
                  <th key={section.index} className="p-2">
                    {section.label}
                  </th>
                ))}
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {sortedTeams.map(({ saved, index }) => (
                <TeamRow key={index} index={index} saved={saved} catalog={catalog} onEdit={editTeam} onDelete={askDeleteTeam} />
              ))}
            </tbody>
          </table>
        ) : (
          <div className="flex flex-col gap-3">
            {teams.map((saved, index) => (
              <TeamCard
                key={index}
                index={index}
                saved={saved}
                catalog={catalog}
                order={cardOrder.get(index) ?? 0}
                onEdit={editTeam}
                onDelete={askDeleteTeam}
              />
            ))}
          </div>
        )
      )}

      {editor && (
        <OffenseTeamEditorDialog
          initial={editor.index !== null ? teams[editor.index] : undefined}
          teams={teams}
          editIndex={editor.index ?? undefined}
          catalog={catalog}
          onSave={saveTeam}
          onCancel={() => setEditor(null)}
        />
      )}
      {deleteIndex !== null && teams[deleteIndex] && (
        <ConfirmDialog
          message={`Delete team "${displayTeamName(teams[deleteIndex].name)}"? This can't be undone.`}
          confirmLabel="Delete"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteIndex(null)}
        />
      )}
    </div>
  );
}
