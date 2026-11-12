import { drawSprite, drawSpriteFlipped } from "./atlas";
import type { ISortedDraw } from "./renderSorted";
import { getTreeTallSprite, type ITallSprite } from "./tallSprites";
import {
  getPlantedTreeLook,
  type ITreeLook,
  type ITreeSchedule,
  type ITreeSprite,
} from "./tree";

function getTreeSpriteOrigin({ x, y }: IPlantedTree, { offset }: ITreeSprite) {
  return { x: x * 16 + offset.x, y: y * 16 + offset.y };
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

export function getTreeDraw(
  context: CanvasRenderingContext2D,
  treesImage: CanvasImageSource,
  plantedTree: IPlantedTree,
  schedule: ITreeSchedule,
  date: number,
): Pick<ISortedDraw, "draw" | "tall"> | undefined {
  const look = getPlantedTreeLook(plantedTree, schedule, date);

  if (look === undefined) {
    return undefined;
  }

  return {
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
  const origin = getTreeSpriteOrigin(plantedTree, look.sprite);

  drawSprite(context, treesImage, look.sprite.rect, origin.x, origin.y);
  renderFruitToContext(context, treesImage, plantedTree, look);
}
