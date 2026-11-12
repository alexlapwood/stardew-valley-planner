import { isOnDay } from "./daySpan";
import type { IDragGap } from "./dragPlacement";
import { forEachFarmItem, getFarmItemDays } from "./farm";
import {
  getGapReach,
  getPatternSpacing,
  type IGapPattern,
  isPatternOffset,
} from "./gapPattern";
import { getItemGap, getRangeKey } from "./itemGap";
import { getRangePattern } from "./rangePattern";
import { getWaterRangeOn } from "./sprinklerRange";
import { createTileBuckets } from "./tileBuckets";

// spacing is that of the pattern of the range that an old thing has on the
// start day of the drag, when a part in a sprinkler makes it bigger.
export interface IOldTile extends IFarmTile {
  spacing?: number;
}

// A sprinkler in hand holds no part, but an old one keeps the new ones away
// by the pattern of the range that its part gives it on the day.
function getOldSpacing(
  currentEquipment: IFarmEquipment,
  old: IInstalledEquipment,
  date: number,
) {
  const range = getWaterRangeOn(currentEquipment, old, date);
  const pattern = range && getRangePattern("waterRange", range);

  return pattern && getPatternSpacing(pattern);
}

// A held thing has no range, so it keeps no new thing away (soilMaps).
function findOldTiles(
  currentEquipment: IFarmEquipment,
  rangeKey: string,
  date: number,
) {
  const tiles: IOldTile[] = [];

  forEachFarmItem(currentEquipment, (old) => {
    if (
      old.slot === undefined &&
      isOnDay(getFarmItemDays(old), date) &&
      getRangeKey(old) === rangeKey
    ) {
      const spacing = getOldSpacing(currentEquipment, old, date);

      tiles.push({ spacing, x: old.x, y: old.y });
    }
  });

  return tiles;
}

// A thing of the drag keeps the gap when each thing of the drag in its reach
// is a whole number of steps away. An old thing does not move the pattern of
// the drag: it only keeps the new things half as far away as 2 things of its
// pattern are. With the full distance, an old thing off the pattern also
// keeps away new things that its own range does not stand in for, so the
// drag leaves more tiles without cover. An old thing that is that close is
// in reach, because (across, 0) and the step back to the same column are
// steps of the pattern, or in the reach of the bigger pattern of its part.
export function createPatternGap(
  pattern: IGapPattern,
  oldTiles: readonly IOldTile[] = [],
): IDragGap<IFarmTile> {
  const reach = getGapReach(pattern);
  const spacing = getPatternSpacing(pattern);
  const spacings = oldTiles.map((old) => old.spacing ?? spacing);
  const oldReach = Math.ceil(Math.sqrt(Math.max(spacing, ...spacings)) / 2);
  const dragTiles = createTileBuckets<IFarmTile>(reach);
  const old = createTileBuckets<IOldTile>({
    x: Math.max(reach.x, oldReach),
    y: Math.max(reach.y, oldReach),
  });
  const clashes = (tile: IFarmTile) => (other: IFarmTile) => {
    const dx = tile.x - other.x;
    const dy = tile.y - other.y;

    return (
      Math.abs(dx) <= reach.x &&
      Math.abs(dy) <= reach.y &&
      !isPatternOffset(pattern, dx, dy)
    );
  };
  const isTooClose = (tile: IFarmTile) => (other: IOldTile) =>
    (tile.x - other.x) ** 2 + (tile.y - other.y) ** 2 <
    (other.spacing ?? spacing) / 4;

  oldTiles.forEach(old.add);

  return {
    add: dragTiles.add,
    // A tile of the pattern that an old thing keeps empty still holds its
    // place in the pattern, or the next tiles would start a new pattern
    // that is not in line with the press tile.
    keeps: (tile) => {
      if (dragTiles.someNear(tile, clashes(tile))) {
        return false;
      }

      if (old.someNear(tile, isTooClose(tile))) {
        dragTiles.add(tile);

        return false;
      }

      return true;
    },
  };
}

// The gap of a drag of the thing, with the things of the plan that have the
// same range and show on its start day. currentEquipment is the equipment
// as it shows.
export function getDragGap(
  thing: IInstalledEquipment,
  currentEquipment: IFarmEquipment,
): IDragGap<IFarmTile> | undefined {
  const gap = getItemGap(thing);

  if (gap === undefined) {
    return undefined;
  }

  return createPatternGap(
    gap.pattern,
    gap.rangeKey === undefined
      ? []
      : findOldTiles(currentEquipment, gap.rangeKey, thing.dateInstalled),
  );
}
