import { isBushHereToday } from "./bushes";
import { getEquipmentDepth, getMiddleDepth } from "./drawDepths";
import {
  forEachFarmItem,
  getFenceMap,
  isCropHereToday,
  isEquipmentHereToday,
} from "./farm";
import { isGiantCropHereToday } from "./giantCrops";
import { getItem } from "./items";
import { isHeldThing, isRugThing } from "./planThings";
import { getBushDraw } from "./renderBushes";
import { renderCropToContext } from "./renderCrops";
import { type IItemMotion, renderEquipmentToContext } from "./renderEquipment";
import { renderFenceToContext } from "./renderFences";
import { renderFurnitureToContext } from "./renderFurniture";
import { getGiantCropDraw } from "./renderGiantCrops";
import { getHeldDraw } from "./renderHeld";
import type { IHeldScene } from "./renderHeldParts";
import type { ISortedDraw } from "./renderSorted";
import { getTreeDraw } from "./renderTrees";
import type { ISpriteTarget } from "./sprites";
import { isTreeHereToday, type ITreeSchedule } from "./tree";

export interface IItemImages {
  bushes: CanvasImageSource;
  crops: CanvasImageSource;
  fences: CanvasImageSource;
  giantCrops: CanvasImageSource;
  items: CanvasImageSource;
  trees: CanvasImageSource;
}

type TItemDraw = Pick<ISortedDraw, "depth" | "draw" | "tall"> &
  Partial<Pick<ISortedDraw, "layer">>;

export type TGetTreeSchedule = (plantedTree: IPlantedTree) => ITreeSchedule;

// holders are the things as they show, with the holders of the held things.
interface IItemScene extends IHeldScene, IItemMotion {
  fenceMap: string[][];
  getTreeSchedule: TGetTreeSchedule;
  holders: IFarmItems<TFarmItem[]>;
}

function getItemDraw(
  target: ISpriteTarget,
  images: IItemImages,
  farmItem: TFarmItem,
  scene: IItemScene,
): TItemDraw | undefined {
  const { date, fenceMap, getTreeSchedule, time } = scene;

  if (farmItem.type === "crop") {
    return isCropHereToday(farmItem, date)
      ? {
          depth: getMiddleDepth(farmItem),
          draw: () => {
            renderCropToContext(target, images.crops, farmItem, date);
          },
        }
      : undefined;
  }

  if (farmItem.type === "giantCrop") {
    return isGiantCropHereToday(farmItem, date)
      ? getGiantCropDraw(target, images.giantCrops, farmItem)
      : undefined;
  }

  if (farmItem.type === "bush") {
    return isBushHereToday(farmItem, date)
      ? getBushDraw(target, images.bushes, farmItem, date)
      : undefined;
  }

  if (farmItem.type === "tree") {
    return isTreeHereToday(farmItem, date)
      ? getTreeDraw(
          target,
          images.trees,
          farmItem,
          getTreeSchedule(farmItem),
          date,
        )
      : undefined;
  }

  if (!isEquipmentHereToday(farmItem, date)) {
    return undefined;
  }

  if (isHeldThing(farmItem)) {
    return getHeldDraw(target, images.items, farmItem, scene);
  }

  const kind = getItem(farmItem.equipmentId)?.kind;
  const depth = getEquipmentDepth(farmItem, scene.water?.farm);

  if (kind === "fence") {
    return {
      depth,
      draw: () => {
        renderFenceToContext(target, images.fences, farmItem, fenceMap);
      },
    };
  }

  if (kind === "furniture") {
    return isRugThing(farmItem)
      ? undefined
      : {
          depth,
          draw: () => {
            renderFurnitureToContext(target, images.items, farmItem, time);
          },
        };
  }

  return kind === "floor" || kind === "grass"
    ? undefined
    : {
        depth,
        draw: () => {
          renderEquipmentToContext(target, images.items, farmItem, scene);
        },
      };
}

// fenceMap gives the fences that each fence joins to, which can be fences
// that the draws do not have. A floor and a rug draw on the ground, so they
// have no sorted draw, and grass draws each blade on its own (renderGrass).
// holders has the holders of the held things, which can be things that the
// draws do not have.
export function getItemDraws(
  target: ISpriteTarget,
  images: IItemImages,
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  getTreeSchedule: TGetTreeSchedule,
  fenceMap = getFenceMap(farmItems, date),
  motion: IItemMotion = {},
  holders = farmItems,
  hand?: IFarmItems<TFarmItem[]>,
) {
  const draws: ISortedDraw[] = [];
  const scene = {
    ...motion,
    date,
    drawn: farmItems,
    fenceMap,
    getTreeSchedule,
    hand,
    holders,
  };

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    const itemDraw = getItemDraw(target, images, farmItem, scene);

    if (itemDraw !== undefined) {
      draws.push({ layer: "item", ...itemDraw });
    }
  });

  return draws;
}

// The game draws the rugs with the floors, after them, so a rug is under the
// soil, the shadows and the sprites of the things on it
// (SV › GameLocation.drawFloorDecorations). A lower rug covers a higher one.
export function renderRugsToContext(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  equipment: IFarmEquipment,
  date: number,
) {
  forEachFarmItem<IInstalledEquipment>(equipment, (piece) => {
    if (isRugThing(piece) && isEquipmentHereToday(piece, date)) {
      renderFurnitureToContext(target, itemsImage, piece);
    }
  });
}
