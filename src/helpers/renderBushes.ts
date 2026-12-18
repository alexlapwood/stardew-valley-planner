import { drawSprite, drawSpriteFlipped } from "./atlas";
import {
  getBushFootprint,
  getBushKind,
  getBushSprite,
  isBushFlipped,
  isBushHereToday,
} from "./bushes";
import { getSeasonName } from "./date";
import { getBushDepth } from "./drawDepths";
import { forEachFarmItem } from "./farm";
import type { ISortedDraw } from "./renderSorted";
import type { ISpriteTarget } from "./sprites";

const tileSize = 16;

// The game flips the shadow with the bush (SV › Bush.draw).
function drawBushPiece(
  target: ISpriteTarget,
  bushesImage: CanvasImageSource,
  bush: IFarmBush,
  { offset, sprite }: ISpritePiece,
) {
  const draw = isBushFlipped(bush) ? drawSpriteFlipped : drawSprite;

  draw(
    target,
    bushesImage,
    sprite,
    bush.x * tileSize + offset.x,
    bush.y * tileSize + offset.y,
  );
}

// The game draws the shadows of the bushes under all the sprites, so they
// draw on the ground. farmItems are the things as they show.
export function drawBushShadows(
  target: ISpriteTarget,
  bushesImage: CanvasImageSource,
  farmItems: IFarmItems<TFarmItem[]>,
  date: number,
) {
  forEachFarmItem<TFarmItem>(farmItems, (farmItem) => {
    if (
      farmItem.type === "bush" &&
      farmItem.noShadow !== true &&
      isBushHereToday(farmItem, date)
    ) {
      drawBushPiece(
        target,
        bushesImage,
        farmItem,
        getBushKind(farmItem).shadow,
      );
    }
  });
}

// The planner draws the bush with no berries.
export function getBushDraw(
  target: ISpriteTarget,
  bushesImage: CanvasImageSource,
  bush: IPlantedBush,
  date: number,
): Pick<ISortedDraw, "depth" | "draw" | "tall"> {
  const { offset, rect } = getBushSprite(bush, getSeasonName(date));
  const [, , width, height] = rect;

  return {
    depth: getBushDepth(bush),
    draw: () => {
      drawBushPiece(target, bushesImage, bush, { offset, sprite: rect });
    },
    tall: {
      base: getBushFootprint(bush),
      drawn: {
        height,
        width,
        x: bush.x * tileSize + offset.x,
        y: bush.y * tileSize + offset.y,
      },
    },
  };
}
