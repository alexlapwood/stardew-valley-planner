import { getBushTiles } from "./bushes";
import type { IBushGhost } from "./bushReturn";
import { getBushDraw } from "./renderBushes";
import type { ISortedDraw } from "./renderSorted";
import { eraseRed } from "./silhouette";
import { type ISpriteTarget, withRecolour } from "./sprites";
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

// A red ghost is its sprite in the red of the erase (silhouette), as the
// erase shows a thing that goes.
export function getBushGhostDraws(
  target: ISpriteTarget,
  bushesImage: HTMLImageElement,
  ghosts: readonly IBushGhost[],
  { date, hand }: IGhostScene,
): ISortedDraw[] {
  const redTarget = withRecolour(target, eraseRed);

  return ghosts.flatMap(({ bush, isRed }): ISortedDraw[] => {
    if (isInHand(hand, bush)) {
      return [];
    }

    const { draw, ...bushDraw } = getBushDraw(
      isRed ? redTarget : target,
      bushesImage,
      bush,
      date,
    );

    return [
      {
        ...bushDraw,
        draw: () => {
          target.withAlpha(isRed ? redGhostAlpha : ghostAlpha, draw);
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
