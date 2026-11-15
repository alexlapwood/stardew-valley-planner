import { bushes } from "../data/game/bushes.json";

type Cell = Record<string, unknown>;

// The game makes the bushes with the farm, before the first day, and cannot
// cut a bush that is not destroyable, so no erase ends it.
export function isBushCell(cell: Cell): cell is Cell & IPlantedBush {
  return (
    typeof cell.size === "string" &&
    Object.hasOwn(bushes, cell.size) &&
    typeof cell.destroyable === "boolean" &&
    (cell.noShadow === undefined || cell.noShadow === true) &&
    cell.datePlanted === 0 &&
    (cell.dateDestroyed === undefined ||
      (cell.destroyable && typeof cell.dateDestroyed === "number")) &&
    cell.type === "bush"
  );
}
