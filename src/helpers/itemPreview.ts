import type { IDragRegion } from "./dragPlacement";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { forEachTileInRegion } from "./farm";
import type { TPickFloorVariant } from "./floorVariant";
import { checkCropsToPlant, type ICurrentItems } from "./itemPlacement";
import { findEarlyEnd, type IEarlyEnd } from "./shownDays";
import { previewTreesToPlant, treesForRegion } from "./treePlacement";

// pickFloorVariant gives the look of a random floor, which only the sprite
// of the preview needs.
export interface IItemRequest {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  pickFloorVariant?: TPickFloorVariant;
  region: IDragRegion;
  selectedItem: ISelectedItem;
}

// placed are the things that the click puts down, and refused the others.
// blocked are the placed trees that a thing beside them stops from growing
// (treeGrowth), and blockerTiles are the tiles of those things. placedTiles
// and refusedTiles are the tiles that take the new things and that do not,
// so a piece of furniture that does not go down can still show the good
// tiles of its box. gapTiles are the tiles of the drag that get no thing
// only because of the gap (dragGap), with no box of a thing on them.
interface IItemCheck {
  blocked: TFarmItem[];
  blockerTiles: IFarmTile[];
  gapTiles: IFarmTile[];
  placed: TFarmItem[];
  placedTiles: IFarmTile[];
  refused: TFarmItem[];
  refusedTiles: IFarmTile[];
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
  pickFloorVariant,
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
      gapTiles: [],
      placed: plantableCrops,
      placedTiles: plantableCrops,
      refused: unplantableCrops,
      refusedTiles: unplantableCrops,
    };
  }

  if (selectedItem.type === "tree") {
    const {
      blockedTrees,
      blockerTiles,
      freeTrees,
      skippedTrees,
      unplantableTrees,
    } = previewTreesToPlant(
      treesForRegion(selectedItem.id, region, date),
      currentItems,
      farmMap,
    );

    const placed = [...freeTrees, ...blockedTrees];

    return {
      blocked: blockedTrees,
      blockerTiles,
      gapTiles: skippedTrees,
      placed,
      placedTiles: placed,
      refused: unplantableTrees,
      refusedTiles: unplantableTrees,
    };
  }

  if (selectedItem.type !== "equipment") {
    return undefined;
  }

  const check = checkEquipmentDrag(
    equipmentForRegion(selectedItem, region, date, pickFloorVariant),
    currentItems,
    farmMap,
  );

  return {
    blocked: [],
    blockerTiles: [],
    gapTiles: check.gapTiles,
    placed: check.installableEquipment,
    placedTiles: check.freeTiles,
    refused: check.notInstallableEquipment,
    refusedTiles: check.blockedTiles,
  };
}

// crops has the seeds and the saplings in hand.
export interface IHandItems {
  crops: IFarmCrops;
  equipment: IFarmEquipment;
}

function addAt<T extends TFarmItem>(farmItems: IFarmItems<T[]>, thing: T) {
  const row = (farmItems[thing.y] ??= {});

  row[thing.x] = [...(row[thing.x] ?? []), thing];
}

// The preview shows each thing that the click puts down as it is when placed,
// so a seed shows its first stage. A thing shows on its own: only a thing
// with a red tile of its own has no sprite, as a piece of furniture with 1
// red tile in its box. An amber tile (⏳) is not red.
export function getHandItems(preview: IItemPreview | undefined): IHandItems {
  const hand: IHandItems = { crops: {}, equipment: {} };

  preview?.placed.forEach((thing) => {
    if (thing.type === "equipment") {
      addAt(hand.equipment, thing);
    } else {
      addAt(hand.crops, thing);
    }
  });

  return hand;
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
