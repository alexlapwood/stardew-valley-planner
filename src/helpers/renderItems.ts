import { crops } from "../data/game/crops.json";
import { drawSpriteOnTile } from "./atlas";
import { isBushHereToday } from "./bushes";
import { getCropSprites } from "./crop";
import { getSeasonName } from "./date";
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
import { type IItemMotion, renderEquipmentToContext } from "./renderEquipment";
import { renderFenceToContext } from "./renderFences";
import { renderFurnitureToContext } from "./renderFurniture";
import { getGiantCropDraw } from "./renderGiantCrops";
import { getHeldDraw } from "./renderHeld";
import type { IHeldScene } from "./renderHeldParts";
import type { ISortedDraw } from "./renderSorted";
import { getTreeDraw } from "./renderTrees";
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
  context: CanvasRenderingContext2D,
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
            renderCropToContext(context, images.crops, farmItem, date);
          },
        }
      : undefined;
  }

  if (farmItem.type === "giantCrop") {
    return isGiantCropHereToday(farmItem, date)
      ? getGiantCropDraw(context, images.giantCrops, farmItem)
      : undefined;
  }

  if (farmItem.type === "bush") {
    return isBushHereToday(farmItem, date)
      ? getBushDraw(context, images.bushes, farmItem, date)
      : undefined;
  }

  if (farmItem.type === "tree") {
    return isTreeHereToday(farmItem, date)
      ? getTreeDraw(
          context,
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
    return getHeldDraw(context, images.items, farmItem, scene);
  }

  const kind = getItem(farmItem.equipmentId)?.kind;
  const depth = getEquipmentDepth(farmItem, scene.water?.farm);

  if (kind === "fence") {
    return {
      depth,
      draw: () => {
        renderFenceToContext(context, images.fences, farmItem, fenceMap);
      },
    };
  }

  if (kind === "furniture") {
    return isRugThing(farmItem)
      ? undefined
      : {
          depth,
          draw: () => {
            renderFurnitureToContext(context, images.items, farmItem, time);
          },
        };
  }

  return kind === "floor" || kind === "grass"
    ? undefined
    : {
        depth,
        draw: () => {
          renderEquipmentToContext(context, images.items, farmItem, scene);
        },
      };
}

// fenceMap gives the fences that each fence joins to, which can be fences
// that the draws do not have. A floor and a rug draw on the ground, so they
// have no sorted draw, and grass draws each blade on its own (renderGrass).
// holders has the holders of the held things, which can be things that the
// draws do not have.
export function getItemDraws(
  context: CanvasRenderingContext2D,
  images: IItemImages,
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  getTreeSchedule: TGetTreeSchedule,
  fenceMap = getFenceMap(farmItems, date),
  motion: IItemMotion = {},
  holders = farmItems,
) {
  const draws: ISortedDraw[] = [];
  const scene = { ...motion, date, fenceMap, getTreeSchedule, holders };

  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    const itemDraw = getItemDraw(context, images, farmItem, scene);

    if (itemDraw !== undefined) {
      draws.push({ layer: "item", ...itemDraw });
    }
  });

  return draws;
}

export function renderCropToContext(
  context: CanvasRenderingContext2D,
  cropsImage: CanvasImageSource,
  plantedCrop: IPlantedCrop,
  date: number,
) {
  const { cropId, datePlanted, x, y } = plantedCrop;

  getCropSprites(
    crops[cropId],
    date - datePlanted,
    x,
    y,
    getSeasonName(date),
  ).forEach((rect) => {
    drawSpriteOnTile(context, cropsImage, rect, x, y);
  });
}

// The game draws the rugs with the floors, after them, so a rug is under the
// soil, the shadows and the sprites of the things on it
// (SV › GameLocation.drawFloorDecorations). A lower rug covers a higher one.
export function renderRugsToContext(
  context: CanvasRenderingContext2D,
  itemsImage: CanvasImageSource,
  equipment: IFarmEquipment,
  date: number,
) {
  forEachFarmItem<IInstalledEquipment>(equipment, (piece) => {
    if (isRugThing(piece) && isEquipmentHereToday(piece, date)) {
      renderFurnitureToContext(context, itemsImage, piece);
    }
  });
}
