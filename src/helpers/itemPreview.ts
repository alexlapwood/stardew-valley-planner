import type { IDragRegion } from "./dragPlacement";
import { equipmentForRegion } from "./equipmentPlacement";
import { forEachTileInRegion } from "./farm";
import {
  checkCropsToPlant,
  checkEquipmentToInstall,
  type ICurrentItems,
} from "./itemPlacement";
import { findEarlyEnd, type IEarlyEnd } from "./shownDays";
import { previewTreesToPlant, treesForRegion } from "./treePlacement";

export interface IItemRequest {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  region: IDragRegion;
  selectedItem: ISelectedItem;
}

// placed are the things that the click puts down, and refused the others.
// blocked are the placed trees that a thing beside them stops from growing
// (treeGrowth), and blockerTiles are the tiles of those things.
interface IItemCheck {
  blocked: TFarmItem[];
  blockerTiles: IFarmTile[];
  placed: TFarmItem[];
  refused: TFarmItem[];
}

// earlyEnds has the end of each placed thing that a later thing ends (⏳).
export interface IItemPreview extends IItemCheck {
  earlyEnds: IEarlyEnd[];
}

export function cropsForRegion(
  cropId: string,
  region: IDragRegion,
  date: number,
) {
  const cropsToPlant: IPlantedCrop[] = [];

  forEachTileInRegion(region, (x, y) => {
    cropsToPlant.push({ cropId, datePlanted: date, type: "crop", x, y });
  });

  return cropsToPlant;
}

function checkItems({
  currentItems,
  date,
  farmMap,
  region,
  selectedItem,
}: IItemRequest): IItemCheck | undefined {
  if (selectedItem.type === "crop") {
    const { plantableCrops, unplantableCrops } = checkCropsToPlant(
      cropsForRegion(selectedItem.id, region, date),
      currentItems,
      farmMap,
    );

    return {
      blocked: [],
      blockerTiles: [],
      placed: plantableCrops,
      refused: unplantableCrops,
    };
  }

  if (selectedItem.type === "tree") {
    const { blockedTrees, blockerTiles, freeTrees, unplantableTrees } =
      previewTreesToPlant(
        treesForRegion(selectedItem.id, region, date),
        currentItems,
        farmMap,
      );

    return {
      blocked: blockedTrees,
      blockerTiles,
      placed: [...freeTrees, ...blockedTrees],
      refused: unplantableTrees,
    };
  }

  if (selectedItem.type !== "equipment") {
    return undefined;
  }

  const { installableEquipment, notInstallableEquipment } =
    checkEquipmentToInstall(
      equipmentForRegion(selectedItem, region, date),
      currentItems,
      farmMap,
    );

  return {
    blocked: [],
    blockerTiles: [],
    placed: installableEquipment,
    refused: notInstallableEquipment,
  };
}

// The amber tiles of the canvas and the count of the notice must agree, so
// both come from this preview.
export function previewItems(request: IItemRequest): IItemPreview | undefined {
  const check = checkItems(request);

  return check === undefined
    ? undefined
    : {
        ...check,
        earlyEnds: check.placed.flatMap((thing) => {
          const earlyEnd = findEarlyEnd(request.currentItems, thing);

          return earlyEnd === undefined ? [] : [earlyEnd];
        }),
      };
}
