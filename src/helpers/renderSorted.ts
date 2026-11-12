import type { ITallSprite } from "./tallSprites";

export type TSortedLayer = "afterRow" | "building" | "front" | "held" | "item";

export type TSortedPlace = "over" | "under";

// fadedDraw is the draw of a tall sprite that does its own fade, because some
// of its parts do not fade. place puts the draw under or over all the other
// draws of its row and layer, as a green tile goes under the thing in hand
// and an erase tile goes over the building that goes.
export interface ISortedDraw {
  draw: () => void;
  fadedDraw?: () => void;
  layer: TSortedLayer;
  place?: TSortedPlace;
  row: number;
  tall?: ITallSprite;
}

// The game sorts a Front tile as if it were one row lower, under the sprites of
// that lower row. So in one row the sprites go first and the Front tiles last:
// a Front tile covers the sprites of its own row, and the sprites of the next
// row cover it. A building sorts on the bottom line of a row, its bottom row
// less its SortTileOffset, over the items in that row (SV › Building.draw). A
// sprite that sorts below the bottom line of its row, such as a bush, goes
// after all of its row, also the Front tiles. A thing on a table sorts just
// below the bottom of the table's box, so it goes over all the items of the
// row of that bottom (SV › Furniture.draw).
const layerOrder: Record<TSortedLayer, number> = {
  afterRow: 4,
  building: 2,
  front: 3,
  held: 1,
  item: 0,
};

const placeOrder = { over: 1, under: -1 };

const tileSize = 16;

// A sprite that sorts sortY pixels below the top of its footprint goes in the
// first row whose bottom line is at or below that depth, as for an item in
// that row.
export function getSortRow(top: number, sortY: number) {
  return top + Math.ceil(sortY / tileSize) - 1;
}

const getPlaceOrder = ({ place }: ISortedDraw) =>
  place === undefined ? 0 : placeOrder[place];

export function sortDraws(draws: readonly ISortedDraw[]) {
  return draws.toSorted(
    (a, b) =>
      a.row - b.row ||
      layerOrder[a.layer] - layerOrder[b.layer] ||
      getPlaceOrder(a) - getPlaceOrder(b),
  );
}

export function renderSortedDraws(draws: readonly ISortedDraw[]) {
  sortDraws(draws).forEach(({ draw }) => {
    draw();
  });
}
