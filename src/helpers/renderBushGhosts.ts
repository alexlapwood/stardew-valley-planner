import { getBushTiles } from "./bushes";
import type { IBushGhost } from "./bushReturn";
import { getBushDraw } from "./renderBushes";
import type { ISortedDraw } from "./renderSorted";
import { getRedTint } from "./silhouette";
import type { TTileMark } from "./tileMarks";

// A ghost is faint, so that it does not look like a bush of the plan. A red
// ghost is a warning, so it fades less.
export const ghostAlpha = 0.35;
export const redGhostAlpha = 0.5;

// hand has the bushes that the click puts back, which draw as the plan
// draws them, in the place of their ghosts.
interface IGhostScene {
  date: number;
  hand: IFarmCrops;
}

const isInHand = (hand: IFarmCrops, { x, y }: IFarmTile) =>
  (hand[y]?.[x] ?? []).some(({ type }) => type === "bush");

function drawFaint(
  context: CanvasRenderingContext2D,
  alpha: number,
  draw: () => void,
) {
  const { globalAlpha } = context;

  context.globalAlpha = globalAlpha * alpha;
  draw();
  context.globalAlpha = globalAlpha;
}

// A red ghost is the red copy of its sprite (silhouette), as the erase shows
// a thing that goes.
export function getBushGhostDraws(
  context: CanvasRenderingContext2D,
  bushesImage: HTMLImageElement,
  ghosts: readonly IBushGhost[],
  { date, hand }: IGhostScene,
): ISortedDraw[] {
  const redImage = ghosts.some(({ isRed }) => isRed)
    ? getRedTint(bushesImage)
    : undefined;

  return ghosts.flatMap(({ bush, isRed }): ISortedDraw[] => {
    const image = isRed ? redImage : bushesImage;

    if (image === undefined || isInHand(hand, bush)) {
      return [];
    }

    const { draw, ...bushDraw } = getBushDraw(context, image, bush, date);

    return [
      {
        ...bushDraw,
        draw: () => {
          drawFaint(context, isRed ? redGhostAlpha : ghostAlpha, draw);
        },
        layer: "item",
      },
    ];
  });
}

const tileKey = ({ x, y }: IFarmTile) => `${x},${y}`;

// The red tiles of a red ghost show while the ghost does, in the box and out
// of it. handRedTiles are the red tiles of the thing in hand, which already
// mark a red ghost that the click refuses, and a tile that draws red 2 times
// is darker.
export function getBushGhostMarks(
  ghosts: readonly IBushGhost[],
  handRedTiles: readonly IFarmTile[] = [],
): TTileMark[] {
  const handRed = new Set(handRedTiles.map(tileKey));

  return ghosts
    .filter(({ isRed }) => isRed)
    .flatMap(({ bush }) => getBushTiles(bush))
    .filter((tile) => !handRed.has(tileKey(tile)))
    .map((tile): TTileMark => ({ colour: "red", depth: "top", tile }));
}
