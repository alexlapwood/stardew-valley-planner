import { isGiantCropId } from "../helpers/giantCrops";

type Cell = Record<string, unknown>;

// A plan from before the giant crops has no giant crop cells, so it reads as
// before, and the plan keeps its version.
export function isGiantCropCell(cell: Cell): cell is Cell & IPlantedGiantCrop {
  return (
    isGiantCropId(cell.giantCropId) &&
    (cell.dateDestroyed === undefined ||
      typeof cell.dateDestroyed === "number") &&
    typeof cell.datePlanted === "number" &&
    cell.type === "giantCrop"
  );
}
