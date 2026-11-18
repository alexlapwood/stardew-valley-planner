import { checkBushesToPutBack } from "./bushReturn";
import type { IDragRegion } from "./dragPlacement";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { forEachTileInRegion } from "./farm";
import {
  checkGiantCropsToPlant,
  giantCropsForRegion,
} from "./giantCropPlacement";
import type { THolder } from "./holderFinds";
import { checkCropsToPlant, type ICurrentItems } from "./itemPlacement";
import { getThingTiles } from "./planThings";
import type { TPickRandom } from "./randomPicker";
import { findEarlyEnd, type IEarlyEnd, type IPlanThings } from "./shownDays";
import { findTreesStoppedOn } from "./treeGrowth";
import { previewTreesToPlant, treesForRegion } from "./treePlacement";

// pickRandom gives the random look of a thing, which only the sprite of the
// preview needs.
export interface IItemRequest {
  currentItems: ICurrentItems;
  date: number;
  farmMap: IFarmMap;
  pickRandom?: TPickRandom;
  region: IDragRegion;
  selectedItem: ISelectedItem;
}

// placed are the things that the click puts down, and refused the others.
// blocked are the trees that a thing beside them stops from growing
// (treeGrowth): the placed trees, or the trees of the plan beside a placed
// bush. blockerTiles are the tiles of the things beside them. placedTiles
// and refusedTiles are the tiles that take the new things and that do not,
// so a piece of furniture that does not go down can still show the good
// tiles of its box. gapTiles are the tiles of the drag that get no thing
// only because of the gap (dragGap), with no box of a thing on them. holders
// has the holder of each held thing.
interface IItemCheck {
  blocked: TFarmItem[];
  blockerTiles: IFarmTile[];
  gapTiles: IFarmTile[];
  holders?: ReadonlyMap<TFarmItem, THolder>;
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

// A bush that goes back is there from day 0, so it stops each fruit tree
// beside it on the date from the first day of the tree.
function checkBushes(
  plan: IPlanThings,
  region: IDragRegion,
  date: number,
): IItemCheck {
  const check = checkBushesToPutBack(plan, region, date);
  const stopped = findTreesStoppedOn(plan, check.placed, date);

  return {
    ...check,
    blocked: stopped.trees,
    blockerTiles: stopped.blockerTiles,
    placedTiles: check.placed.flatMap(getThingTiles),
  };
}

function checkItems({
  currentItems,
  date,
  farmMap,
  pickRandom,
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

  if (selectedItem.type === "giantCrop") {
    const check = checkGiantCropsToPlant(
      giantCropsForRegion(selectedItem.id, region, date),
      currentItems,
      farmMap,
    );

    return {
      blocked: [],
      blockerTiles: [],
      gapTiles: check.gapTiles,
      placed: check.placed,
      placedTiles: check.freeTiles,
      refused: check.refused,
      refusedTiles: check.blockedTiles,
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

  if (selectedItem.type === "bush") {
    return checkBushes({ ...currentItems, farmMap }, region, date);
  }

  if (selectedItem.type !== "equipment") {
    return undefined;
  }

  const check = checkEquipmentDrag(
    equipmentForRegion(selectedItem, region, date, pickRandom),
    currentItems,
    farmMap,
  );

  return {
    blocked: [],
    blockerTiles: [],
    gapTiles: check.gapTiles,
    holders: check.holders,
    placed: check.installableEquipment,
    placedTiles: check.freeTiles,
    refused: check.notInstallableEquipment,
    refusedTiles: check.blockedTiles,
  };
}

// crops has the seeds, the saplings, the giant crops and the bushes in hand.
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

// A held thing that ends early has amber on all the tiles of its holder, as
// its green tiles are.
function findPreviewEnd(
  plan: IPlanThings,
  thing: TFarmItem,
  holder: THolder | undefined,
) {
  const earlyEnd = findEarlyEnd(plan, thing);

  return earlyEnd === undefined || holder === undefined
    ? earlyEnd
    : { ...earlyEnd, tiles: getThingTiles(holder) };
}

// The amber tiles of the canvas and the count of the notice must agree, so
// both come from this preview.
export function previewItems(request: IItemRequest): IItemPreview | undefined {
  const check = checkItems(request);
  const plan = { ...request.currentItems, farmMap: request.farmMap };

  return check === undefined
    ? undefined
    : {
        ...check,
        earlyEnds: check.placed.flatMap((thing) => {
          const earlyEnd = findPreviewEnd(
            plan,
            thing,
            check.holders?.get(thing),
          );

          return earlyEnd === undefined ? [] : [earlyEnd];
        }),
      };
}
