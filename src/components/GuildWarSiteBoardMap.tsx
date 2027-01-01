import { useCallback, useEffect, useState } from "react";
import { BoardImage } from "./BoardImage";
import { characterPortraitUrl, hasCharacterPortrait } from "../characters/character-portraits";
import { fetchSpawnPointManifest, resolveNumberedSpawnPoints, type SpawnPointManifest } from "../pvp/board-layout";

// Both players place from the same spawn-point group - teamWithPlayerIndex 1 ("player 2's" side)
// - regardless of which of the site's two players' lineup is actually selected; player 1's own
// index (0) is never used for placement. Confirmed by the user; the underlying game reason is
// still a TODO to capture here once we get it.
const PLACEMENT_TEAM_INDEX = 1;

export interface GuildWarLineupSelection {
  characterIds: readonly string[];
  defeatedByCharacterId: ReadonlyMap<string, boolean>;
}

interface GuildWarSiteBoardMapProps {
  boardId: string;
  spawnPointsSet: number | null;
  selection: GuildWarLineupSelection | null;
}

// Board art plus (once a lineup is selected) that lineup's character portraits at their real
// spawn points - same mechanism as ArenaBoardMap, just via resolveSpawnPositionsForTeam's
// explicit team-index parameter (see PLACEMENT_TEAM_INDEX above) instead of ArenaBoardMap's own
// hardcoded opponent-only lookup.
export function GuildWarSiteBoardMap({ boardId, spawnPointsSet, selection }: GuildWarSiteBoardMapProps) {
  const [manifest, setManifest] = useState<SpawnPointManifest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchSpawnPointManifest()
      .then((loaded) => {
        if (!cancelled) setManifest(loaded);
      })
      .catch((loadError) => {
        if (!cancelled) setError(`Failed to load spawn point data: ${loadError}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // See ArenaBoardMap's own comment for why this must be a stable (useCallback, empty deps) ref
  // callback rather than a plain inline function - avoids an infinite update loop when the board
  // image is already in the browser's cache.
  const handleImgRef = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth > 0) {
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    }
  }, []);

  // Every spawn point is numbered 1-5 (the placement slot), whether or not a lineup is selected - on
  // defense an empty slot's number matters as much as an occupied one. The selected lineup's
  // character i sits on spawn point i + 1 (same pairing the placement has always used).
  const spawnPoints = manifest && naturalSize && spawnPointsSet !== null ? resolveNumberedSpawnPoints(manifest, boardId, spawnPointsSet, PLACEMENT_TEAM_INDEX) : [];

  return (
    <div className="relative inline-block max-w-full">
      <BoardImage boardId={boardId} imgRef={handleImgRef} className="block max-w-full rounded" onLoadSize={setNaturalSize} />
      {naturalSize &&
        spawnPoints.map((point) => {
          const characterId = selection?.characterIds[point.position - 1];
          const showPortrait = characterId !== undefined && hasCharacterPortrait(characterId);
          return (
            <div
              key={point.position}
              title={characterId ? `${point.position}: ${characterId}` : `Position ${point.position}`}
              className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${(point.x / naturalSize.width) * 100}%`, top: `${(point.y / naturalSize.height) * 100}%` }}
            >
              {showPortrait ? (
                <img
                  src={characterPortraitUrl(characterId)}
                  className={`h-full w-full rounded-full border border-white/80 object-cover shadow ${
                    selection?.defeatedByCharacterId.get(characterId) ? "opacity-40 grayscale" : ""
                  }`}
                />
              ) : (
                <div className="h-full w-full rounded-full border border-white/80 bg-black/50 shadow" />
              )}
              <span
                className={`absolute flex items-center justify-center rounded-full bg-black/85 font-bold leading-none text-white ring-1 ring-white/80 ${
                  showPortrait ? "-left-1 -top-1 h-3.5 w-3.5 text-[9px]" : "inset-0 text-xs"
                }`}
              >
                {point.position}
              </span>
            </div>
          );
        })}
      {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}
