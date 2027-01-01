import { useCallback, useEffect, useState } from "react";
import { BoardImage } from "./BoardImage";
import { positionKey } from "../guild-war/guild-war-intel";
import { fetchSpawnPointManifest, resolveNumberedSpawnPoints, type SpawnPointManifest } from "../pvp/board-layout";
import type { GuildWarBattlefield, GuildWarSite } from "../api/types";

// Same placement group as GuildWarSiteBoardMap (see its PLACEMENT_TEAM_INDEX comment).
const PLACEMENT_TEAM_INDEX = 1;

interface GuildWarMapGridProps {
  battlefield: GuildWarBattlefield;
  importedPositions: ReadonlySet<string>;
  onSelectSite: (row: number, column: number) => void;
}

function MapCell({
  site,
  imported,
  manifest,
  onSelect,
}: {
  site: GuildWarSite;
  imported: boolean;
  manifest: SpawnPointManifest | null;
  onSelect: () => void;
}) {
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  // Stable ref callback for an already-cached image whose onLoad fired before React attached it -
  // see ArenaBoardMap's comment on the same pattern.
  const handleImgRef = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth > 0) setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
  }, []);

  const spawnPoints =
    manifest && naturalSize && site.boardId && site.spawnPointsSet !== null
      ? resolveNumberedSpawnPoints(manifest, site.boardId, site.spawnPointsSet, PLACEMENT_TEAM_INDEX)
      : [];
  // Sized in the image's own pixels so the badges scale with the thumbnail.
  const radius = naturalSize ? naturalSize.width * 0.04 : 0;

  return (
    <div
      onClick={onSelect}
      // A fifth of the screen's height (less the gaps), so all five rows are visible at once.
      className={`relative flex h-[calc((100vh-3rem)/5)] min-h-24 cursor-pointer items-center justify-center overflow-hidden rounded-lg border bg-white transition hover:border-black/40 dark:bg-neutral-900/40 dark:hover:border-white/40 ${
        imported ? "border-dashed border-amber-500" : "border-black/10 dark:border-white/15"
      }`}
    >
      {site.boardId ? (
        <>
          <BoardImage boardId={site.boardId} imgRef={handleImgRef} onLoadSize={setNaturalSize} className="h-full w-full object-contain" />
          {/* Same viewBox as the image and the default "meet" scaling, so it letterboxes exactly like
              the object-contain image underneath and positions stay on the right spawn points. */}
          {naturalSize && spawnPoints.length > 0 && (
            <svg viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`} className="pointer-events-none absolute inset-0 h-full w-full">
              {spawnPoints.map((point) => (
                <g key={point.position}>
                  <circle cx={point.x} cy={point.y} r={radius} fill="rgba(0,0,0,0.8)" stroke="rgba(255,255,255,0.85)" strokeWidth={radius * 0.12} />
                  <text
                    x={point.x}
                    y={point.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="white"
                    fontWeight="bold"
                    fontSize={radius * 1.3}
                  >
                    {point.position}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </>
      ) : (
        <span className="text-xs text-neutral-500 dark:text-neutral-400">(no map)</span>
      )}
      <span className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-1 text-center text-xs text-white">
        {site.zoneType ?? "(hidden)"}
        {imported && " · imported"}
      </span>
    </div>
  );
}

// All fifteen sites' maps at once, front line at the bottom like the lineup grid.
export function GuildWarMapGrid({ battlefield, importedPositions, onSelectSite }: GuildWarMapGridProps) {
  const rows = battlefield.map((sites, row) => ({ sites, row })).reverse();
  const [manifest, setManifest] = useState<SpawnPointManifest | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Best-effort: without the manifest the thumbnails simply render without position numbers.
    fetchSpawnPointManifest()
      .then((loaded) => {
        if (!cancelled) setManifest(loaded);
      })
      .catch((error) => console.error("[GuildWarMapGrid] spawn point manifest failed to load", error));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-2">
      {rows.map(({ sites, row }) => (
        <div key={row} className="grid grid-cols-3 gap-2">
          {sites.map((site, column) => (
            <MapCell
              key={site.zoneId}
              site={site}
              imported={importedPositions.has(positionKey(row, column))}
              manifest={manifest}
              onSelect={() => onSelectSite(row, column)}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
