import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  MAX_TEAM_NAME_LENGTH,
  addUnit,
  cloneTeam,
  countTeamsPerUnit,
  emptyTeam,
  isTeamSavable,
  moveUnit,
  sortUnitIds,
  teamLimitViolations,
  type OffenseTeam,
  type SavedOffenseTeam,
  type TeamSlot,
  type UnitKind,
  type UnitSortMode,
  unitOrderById,
} from "../guild-war/offense-teams";
import {
  EMPTY_FILTERS,
  buildFilterOptions,
  hasActiveFilters,
  matchesFilters,
  type CharacterFilters,
} from "../guild-war/offense-teams-filters";
import { loadUnitSortMode, storeUnitSortMode } from "../guild-war/offense-teams-prefs";
import { unitKey, type OffenseUnit, type OffenseUnitCatalog } from "../guild-war/offense-teams-view-model";
import { OffenseTeamFilters } from "./OffenseTeamFilters";
import { OffenseTeamUnitTile } from "./OffenseTeamUnitTile";
import { TrashIcon } from "./TeamIcons";

const UNIT_SORTS: { value: UnitSortMode; label: string }[] = [
  { value: "power", label: "Power" },
  { value: "name", label: "Alphabetical" },
];

const BUTTON_CLASS =
  "rounded border border-black/20 px-4 py-1.5 text-sm outline-none transition-colors hover:bg-neutral-100 disabled:cursor-default disabled:opacity-50 dark:border-white/20 dark:hover:bg-neutral-800";

type DropData = { type: "cell"; kind: UnitKind; slot: TeamSlot } | { type: "trash" };
interface DragData {
  kind: UnitKind;
  id: string;
}

interface DropZoneProps {
  zoneId: string;
  data: DropData;
  // Which kind of unit this zone accepts (the trash accepts anything).
  accepts: (kind: UnitKind) => boolean;
  dragging: DragData | null;
  className: string;
  children: ReactNode;
}

function DropZone({ zoneId, data, accepts, dragging, className, children }: DropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id: zoneId, data });
  let state = "border-black/20 dark:border-white/20";
  if (dragging) {
    if (!accepts(dragging.kind)) state = "border-black/10 opacity-40 dark:border-white/10";
    else if (isOver) state = "border-blue-600 bg-blue-100 dark:border-blue-400 dark:bg-blue-950";
    else state = "border-dashed border-blue-500 dark:border-blue-400";
  }
  return (
    <div ref={setNodeRef} className={`${className} ${state}`}>
      {children}
    </div>
  );
}

// A unit already in the team, draggable between cells and to the trash. TouchSensor's press delay
// (see the sensors below) keeps a normal swipe scrolling the page instead of picking the tile up.
function DraggableUnit({ kind, id, catalog }: { kind: UnitKind; id: string; catalog: OffenseUnitCatalog }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: unitKey(kind, id),
    data: { kind, id } satisfies DragData,
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`cursor-grab touch-manipulation outline-none ${isDragging ? "opacity-30" : ""}`}
    >
      <OffenseTeamUnitTile unit={catalog.byKey.get(unitKey(kind, id))} fallbackId={id} />
    </div>
  );
}

interface UnitFlowProps {
  kind: UnitKind;
  units: OffenseUnit[];
  // Visual position of each id (CSS `order`), so a sort change restyles the tiles in place instead
  // of moving ~130 image nodes around in the DOM.
  orderById: ReadonlyMap<string, number>;
  badgeCounts: ReadonlyMap<string, number>;
  inTeam: ReadonlySet<string>;
  // When set, units not in it are hidden (display: none, not unmounted, so filtering stays cheap).
  visibleIds?: ReadonlySet<string>;
  onAdd: (kind: UnitKind, id: string) => void;
}

// Memoized so typing in the name box or starting a drag doesn't re-render every tile.
const UnitFlow = memo(function UnitFlow({ kind, units, orderById, badgeCounts, inTeam, visibleIds, onAdd }: UnitFlowProps) {
  if (units.length === 0) {
    return <p className="text-sm text-neutral-500 dark:text-neutral-400">None found.</p>;
  }
  const noneVisible = visibleIds !== undefined && visibleIds.size === 0;
  return (
    <div className="flex flex-wrap gap-2">
      {noneVisible && <p className="text-sm text-neutral-500 dark:text-neutral-400">No characters match these filters.</p>}
      {units.map((unit) => (
        <button
          key={unit.id}
          type="button"
          onClick={() => onAdd(kind, unit.id)}
          className="cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          style={{ order: orderById.get(unit.id) ?? 0, display: visibleIds && !visibleIds.has(unit.id) ? "none" : undefined }}
          title={unit.name}
        >
          <OffenseTeamUnitTile unit={unit} fallbackId={unit.id} count={badgeCounts.get(unit.id)} dimmed={inTeam.has(`${kind}:${unit.id}`)} />
        </button>
      ))}
    </div>
  );
});

interface OffenseTeamEditorDialogProps {
  // The team being edited, or undefined when adding a new one.
  initial?: SavedOffenseTeam;
  // All saved teams, and which one (if any) is being edited, for the "already in N teams" badge.
  teams: SavedOffenseTeam[];
  editIndex?: number;
  catalog: OffenseUnitCatalog;
  onSave: (saved: SavedOffenseTeam) => void;
  onCancel: () => void;
}

export function OffenseTeamEditorDialog({ initial, teams, editIndex, catalog, onSave, onCancel }: OffenseTeamEditorDialogProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [team, setTeam] = useState<OffenseTeam>(() => (initial ? cloneTeam(initial.team) : emptyTeam()));
  const [sortMode, setSortMode] = useState<UnitSortMode>(loadUnitSortMode);
  const [dragging, setDragging] = useState<DragData | null>(null);
  const [filters, setFilters] = useState<CharacterFilters>(EMPTY_FILTERS);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  // Stop the page behind the dialog from scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Hold briefly to pick a tile up; moving more than the tolerance first means the user is
    // scrolling, so the drag never starts.
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
  );

  const badgeCounts = useMemo(() => countTeamsPerUnit(teams, editIndex), [teams, editIndex]);
  const trimmedName = name.trim();
  const violations = teamLimitViolations(trimmedName, team);
  const savable = isTeamSavable(trimmedName, team);

  const sorted = (ids: readonly string[]) => sortUnitIds(ids, sortMode, catalog.sortInfoById);
  const characterOrder = useMemo(
    () => unitOrderById(catalog.characters.map((u) => u.id), sortMode, catalog.sortInfoById),
    [catalog, sortMode],
  );
  const mowOrder = useMemo(() => unitOrderById(catalog.mows.map((u) => u.id), sortMode, catalog.sortInfoById), [catalog, sortMode]);
  // `${kind}:${id}` for every unit already in the draft, so the flows can dim them.
  const inTeam = useMemo(
    () => new Set([...team[0], ...team[1]].map((id) => `character:${id}`).concat([...team[2], ...team[3]].map((id) => `mow:${id}`))),
    [team],
  );
  const filterOptions = useMemo(
    () => buildFilterOptions(catalog.characters.flatMap((u) => (u.attributes ? [u.attributes] : []))),
    [catalog],
  );
  // null while no filter is set, so the flow skips the check entirely.
  const visibleCharacterIds = useMemo(() => {
    if (filters === EMPTY_FILTERS || !hasActiveFilters(filters)) return undefined;
    return new Set(catalog.characters.filter((u) => u.attributes && matchesFilters(u.attributes, filters)).map((u) => u.id));
  }, [catalog, filters]);
  const addUnitToTeam = useCallback((kind: UnitKind, id: string) => setTeam((t) => addUnit(t, kind, id)), []);

  function chooseSortMode(mode: UnitSortMode) {
    setSortMode(mode);
    storeUnitSortMode(mode);
  }

  function handleDragStart(event: DragStartEvent) {
    setDragging((event.active.data.current as DragData | undefined) ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDragging(null);
    const from = event.active.data.current as DragData | undefined;
    const to = event.over?.data.current as DropData | undefined;
    if (!from || !to) return;
    if (to.type === "trash") setTeam((t) => moveUnit(t, from.kind, from.id, "remove"));
    else if (to.kind === from.kind) setTeam((t) => moveUnit(t, from.kind, from.id, to.slot));
  }

  function cell(kind: UnitKind, slot: TeamSlot, ids: readonly string[]) {
    return (
      <DropZone
        zoneId={`${kind}-${slot}`}
        data={{ type: "cell", kind, slot }}
        accepts={(k) => k === kind}
        dragging={dragging}
        className="flex min-h-[4.5rem] flex-wrap content-start gap-2 rounded border-2 p-2"
      >
        {sorted(ids).map((id) => (
          <DraggableUnit key={id} kind={kind} id={id} catalog={catalog} />
        ))}
      </DropZone>
    );
  }

  const draggedUnit = dragging ? catalog.byKey.get(unitKey(dragging.kind, dragging.id)) : undefined;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-white p-4 text-left dark:bg-neutral-900">
      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-8">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Team name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`Up to ${MAX_TEAM_NAME_LENGTH} characters`}
              className="rounded border border-black/20 bg-transparent px-2 py-1 outline-none focus:border-blue-500 dark:border-white/20"
            />
          </label>

          <div className="flex justify-center gap-4">
            {UNIT_SORTS.map((s) => (
              <label key={s.value} className="flex cursor-pointer items-center gap-1">
                <input type="radio" name="offenseUnitSort" checked={sortMode === s.value} onChange={() => chooseSortMode(s.value)} />
                {s.label}
              </label>
            ))}
          </div>

          <div className="grid grid-cols-[4.5rem_1fr_1fr] items-stretch gap-2">
            <div />
            <div className="text-center text-sm font-semibold">Core</div>
            <div className="text-center text-sm font-semibold">Flex</div>
            <div className="flex items-center text-xs font-semibold">Characters</div>
            {cell("character", "core", team[0])}
            {cell("character", "flex", team[1])}
            <div className="flex items-center text-xs font-semibold">Machines of War</div>
            {cell("mow", "core", team[2])}
            {cell("mow", "flex", team[3])}
          </div>

          <DropZone
            zoneId="trash"
            data={{ type: "trash" }}
            accepts={() => true}
            dragging={dragging}
            className="mx-auto flex h-14 w-24 items-center justify-center rounded border-2 text-neutral-500 dark:text-neutral-400"
          >
            <TrashIcon className="h-7 w-7" />
          </DropZone>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Characters</h3>
            <OffenseTeamFilters
              options={filterOptions}
              filters={filters}
              onChange={setFilters}
              shown={visibleCharacterIds?.size ?? catalog.characters.length}
              total={catalog.characters.length}
            />
            <UnitFlow
              kind="character"
              units={catalog.characters}
              orderById={characterOrder}
              badgeCounts={badgeCounts}
              inTeam={inTeam}
              visibleIds={visibleCharacterIds}
              onAdd={addUnitToTeam}
            />
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Machines of War</h3>
            <UnitFlow kind="mow" units={catalog.mows} orderById={mowOrder} badgeCounts={badgeCounts} inTeam={inTeam} onAdd={addUnitToTeam} />
          </section>

          {violations.length > 0 && (
            <div role="alert" className="rounded border-2 border-red-600 bg-red-50 p-3 text-red-700 dark:bg-red-950 dark:text-red-300">
              <p className="text-lg font-bold">This team is over its limits and can't be saved:</p>
              <ul className="list-inside list-disc text-base font-semibold">
                {violations.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onCancel} className={BUTTON_CLASS}>
              Cancel
            </button>
            <button type="button" disabled={!savable} onClick={() => onSave({ name: trimmedName, team })} className={BUTTON_CLASS}>
              Save
            </button>
          </div>
        </div>

        <DragOverlay>
          {dragging ? <OffenseTeamUnitTile unit={draggedUnit} fallbackId={dragging.id} /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
