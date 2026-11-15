import { trees as treeDetails } from "../data/game/trees.json";

type Cell = Record<string, unknown>;

function isOptionalIndex(value: unknown) {
  return (
    value === undefined ||
    (typeof value === "number" && Number.isInteger(value) && value >= 0)
  );
}

// The game makes a full-grown wild tree only with the farm, before the first
// day.
function isGoodStartsGrown(
  { datePlanted, startsGrown }: Cell,
  { type }: TTree,
) {
  return (
    startsGrown === undefined ||
    (startsGrown === true && datePlanted === 0 && type === "wildTree")
  );
}

export function isTreeCell(cell: Cell): cell is Cell & IPlantedTree {
  return (
    typeof cell.treeId === "string" &&
    Object.hasOwn(treeDetails, cell.treeId) &&
    (cell.dateDestroyed === undefined ||
      typeof cell.dateDestroyed === "number") &&
    typeof cell.datePlanted === "number" &&
    isOptionalIndex(cell.plantOrder) &&
    isGoodStartsGrown(cell, treeDetails[cell.treeId]) &&
    cell.type === "tree"
  );
}
