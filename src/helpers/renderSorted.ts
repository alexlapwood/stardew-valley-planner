import type { ITallSprite } from "./tallSprites";

export type TSortedLayer = "building" | "front" | "held" | "item";

export type TSortedPlace = "over" | "under";

// depth is the depth of the game (drawDepths), and a deeper draw goes on top.
// fadedDraw is the draw of a tall sprite that does its own fade, because some
// of its parts do not fade. place puts the draw under or over all the other
// draws of its depth and layer, as a green tile goes under the thing in hand
// and an erase tile goes over the building that goes.
export interface ISortedDraw {
  depth: number;
  draw: () => void;
  fadedDraw?: () => void;
  layer: TSortedLayer;
  place?: TSortedPlace;
  tall?: ITallSprite;
}

// Many small draws in the order of their depths, as the blades of grass, that
// the sort puts between the other draws in runs, and does not sort 1 by 1.
// drawRange draws the draws from start up to end.
export interface ISortedRun {
  depths: readonly number[];
  drawRange: (start: number, end: number) => void;
}

// The game draws 2 sprites of 1 depth in no fixed order. The planner draws the
// items first, then the held things, the buildings and the Front tiles, so a
// building that sorts on the bottom line of a row goes under the Front tiles
// of that row, as a Front tile sorts 1 row lower (SV › Game1.DrawWorld).
const layerOrder: Record<TSortedLayer, number> = {
  building: 2,
  front: 3,
  held: 1,
  item: 0,
};

const placeOrder = { over: 1, under: -1 };

const getPlaceOrder = ({ place }: ISortedDraw) =>
  place === undefined ? 0 : placeOrder[place];

const compareDraws = (a: ISortedDraw, b: ISortedDraw) =>
  a.depth - b.depth ||
  layerOrder[a.layer] - layerOrder[b.layer] ||
  getPlaceOrder(a) - getPlaceOrder(b);

function findRunEnd(depths: readonly number[], start: number, depth: number) {
  let end = start;

  while (end < depths.length && depths[end] < depth) {
    end += 1;
  }

  return end;
}

function mergeRun(sorted: readonly ISortedDraw[], run: ISortedRun) {
  const merged: ISortedDraw[] = [];
  let start = 0;
  const addRunUnder = (depth: number) => {
    const from = start;
    const end = findRunEnd(run.depths, from, depth);

    if (end > from) {
      merged.push({
        depth: run.depths[from],
        draw: () => {
          run.drawRange(from, end);
        },
        layer: "item",
      });
      start = end;
    }
  };

  sorted.forEach((sortedDraw) => {
    addRunUnder(sortedDraw.depth);
    merged.push(sortedDraw);
  });
  addRunUnder(Number.POSITIVE_INFINITY);

  return merged;
}

export function sortDraws(draws: readonly ISortedDraw[], run?: ISortedRun) {
  const sorted = draws.toSorted(compareDraws);

  return run === undefined ? sorted : mergeRun(sorted, run);
}

export function renderSortedDraws(
  draws: readonly ISortedDraw[],
  run?: ISortedRun,
) {
  sortDraws(draws, run).forEach(({ draw }) => {
    draw();
  });
}
