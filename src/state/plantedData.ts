import { crops as cropDetails } from "../data/game/crops.json";
import { isBushCell } from "./bushData";
import { isGiantCropCell } from "./giantCropData";
import { isTreeCell } from "./treeData";

type Cell = Record<string, unknown>;

function isCropCell(cell: Cell): cell is Cell & IPlantedCrop {
  return (
    typeof cell.cropId === "string" &&
    Object.hasOwn(cropDetails, cell.cropId) &&
    (cell.dateDestroyed === undefined ||
      typeof cell.dateDestroyed === "number") &&
    typeof cell.datePlanted === "number" &&
    cell.type === "crop"
  );
}

export function isPlantedCell(cell: Cell): cell is Cell & TPlantedItem {
  return (
    isCropCell(cell) ||
    isGiantCropCell(cell) ||
    isTreeCell(cell) ||
    isBushCell(cell)
  );
}
