import { trees } from "../data/game/trees.json";
import { drawSprite, drawSpriteFlipped } from "./atlas";
import {
  fromGamePixels,
  fromLayerDepth,
  getBushDepth,
  getRowBottom,
  getTreeStep,
} from "./drawDepths";
import { forEachFarmItem } from "./farm";
import type { ISortedDraw } from "./renderSorted";
import { getTreeTallSprite, type ITallSprite } from "./tallSprites";
import {
  getPlantedTreeLook,
  isTreeHereToday,
  type ITreeLook,
  type ITreeSchedule,
  type ITreeSprite,
} from "./tree";
import { isWildTreeItem } from "./wildTreeGrowth";
import { isWildTreeStumpOn } from "./wildTreeLook";

function getTreeSpriteOrigin({ x, y }: IPlantedTree, { offset }: ITreeSprite) {
  return { x: x * 16 + offset.x, y: y * 16 + offset.y };
}

function drawTreeSprite(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  plantedTree: IPlantedTree,
  sprite: ITreeSprite,
  flipped: boolean,
) {
  const origin = getTreeSpriteOrigin(plantedTree, sprite);
  const draw = flipped ? drawSpriteFlipped : drawSprite;

  draw(context, treesImage, sprite.rect, origin.x, origin.y);
}

// A young tree is a small plant in a big frame, so only a mature tree fades,
// as in the game.
function getMatureTreeTallSprite(
  plantedTree: IPlantedTree,
  { isMature, sprite }: ITreeLook,
): ITallSprite | undefined {
  if (!isMature) {
    return undefined;
  }

  const [, , width, height] = sprite.rect;

  return getTreeTallSprite(plantedTree.y, {
    height,
    width,
    ...getTreeSpriteOrigin(plantedTree, sprite),
  });
}

// The planner draws a full-grown tree as 1 sprite, at the depth of its top,
// which the game sorts over its trunk or stump (SV › Tree.draw,
// FruitTree.draw). A small wild tree and a stump sort at the bottom line of
// the tile, and the game draws a tea bush as a bush (Bush.draw).
function getTreeDepth(
  plantedTree: IPlantedTree,
  { isMature }: ITreeLook,
  date: number,
) {
  const tree = trees[plantedTree.treeId];
  const bottom = getRowBottom(plantedTree.y);
  const step = getTreeStep(plantedTree);

  if (tree.type === "wildTree") {
    return isMature && !isWildTreeStumpOn(tree, date)
      ? bottom + fromGamePixels(2) + step
      : bottom;
  }

  if (tree.type === "teaBush") {
    return getBushDepth(plantedTree);
  }

  return bottom + (isMature ? fromLayerDepth(0.001) : 0) + step;
}

export function getTreeDraw(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  plantedTree: IPlantedTree,
  schedule: ITreeSchedule,
  date: number,
): Pick<ISortedDraw, "depth" | "draw" | "tall"> | undefined {
  const look = getPlantedTreeLook(plantedTree, schedule, date);

  if (look === undefined) {
    return undefined;
  }

  return {
    depth: getTreeDepth(plantedTree, look, date),
    draw: () => {
      renderTreeToContext(context, treesImage, plantedTree, look);
    },
    tall: getMatureTreeTallSprite(plantedTree, look),
  };
}

// The canvas has 1 pixel for each sprite pixel and cannot show the fraction of
// a spot shift, so a rounded spot keeps the fruit sharp.
function renderFruitToContext(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  { x, y }: IPlantedTree,
  { fruit, fruitRect }: ITreeLook,
) {
  if (fruitRect === undefined) {
    return;
  }

  fruit.forEach((spot) => {
    const drawFruit = spot.flipped ? drawSpriteFlipped : drawSprite;

    drawFruit(
      context,
      treesImage,
      fruitRect,
      Math.round(x * 16 + spot.x),
      Math.round(y * 16 + spot.y),
    );
  });
}

export function renderTreeToContext(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  plantedTree: IPlantedTree,
  look: ITreeLook,
) {
  drawTreeSprite(context, treesImage, plantedTree, look.sprite, look.flipped);
  renderFruitToContext(context, treesImage, plantedTree, look);
}

function drawTreeShadow(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  plantedTree: IPlantedTree,
  look: ITreeLook | undefined,
) {
  if (look?.shadow !== undefined) {
    drawTreeSprite(context, treesImage, plantedTree, look.shadow, look.flipped);
  }
}

// The game draws the shadow of a wild tree under all the sprites, so the
// shadows draw on the ground, as the shadows of the bushes do.
export function drawTreeShadows(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
  getTreeSchedule: (plantedTree: IPlantedTree) => ITreeSchedule,
) {
  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (isWildTreeItem(farmItem) && isTreeHereToday(farmItem, date)) {
      drawTreeShadow(
        context,
        treesImage,
        farmItem,
        getPlantedTreeLook(farmItem, getTreeSchedule(farmItem), date),
      );
    }
  });
}
