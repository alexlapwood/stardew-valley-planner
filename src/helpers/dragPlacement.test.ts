import { getDragTiles, placeAlongDrag, squareAround } from "./dragPlacement";

const tiles = (region: Parameters<typeof getDragTiles>[0]) =>
  getDragTiles(region).map(({ x, y }) => [x, y]);

const xsOf = (things: readonly IFarmTile[]) => things.map(({ x }) => x);

describe("getDragTiles", () => {
  it("goes row by row from the tile where the drag started", () => {
    expect(tiles({ x1: 1, x2: 0, y1: 1, y2: 0 })).toEqual([
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]);
    expect(tiles({ x1: 0, x2: 1, y1: 0, y2: 1 })).toEqual([
      [1, 1],
      [0, 1],
      [1, 0],
      [0, 0],
    ]);
  });

  it("gives one tile for a click", () => {
    expect(tiles({ x1: 4, x2: 4, y1: 2, y2: 2 })).toEqual([[4, 2]]);
  });

  it("gives no tiles for a region with no numbers", () => {
    expect(tiles({ x1: NaN, x2: 0, y1: 0, y2: 0 })).toEqual([]);
  });
});

describe("placeAlongDrag", () => {
  const row = [0, 1, 2, 3, 4].map((x) => ({ id: `thing ${x}`, x, y: 0 }));

  it("lets a rule find the things that the drag placed before, by tile", () => {
    const { placed, refused } = placeAlongDrag(row, {
      canPlace: ({ x, y }, placedInDrag) =>
        placedInDrag.at(x - 1, y) === undefined,
    });

    expect(xsOf(placed)).toEqual([0, 2, 4]);
    expect(xsOf(refused)).toEqual([1, 3]);
  });

  it("gives a rule the placed thing itself", () => {
    const things = [
      { id: "first", x: 0, y: 0 },
      { id: "second", x: 1, y: 0 },
    ];
    const found: unknown[] = [];

    placeAlongDrag(things, {
      canPlace: (_, placedInDrag) => {
        found.push(placedInDrag.at(0, 0));

        return true;
      },
    });

    expect(found).toEqual([undefined, things[0]]);
  });

  it("finds a placed thing on each tile of its box, and not only on its top-left tile", () => {
    const wide = { id: "wide", x: 0, y: 0 };
    const found: unknown[] = [];

    placeAlongDrag([wide, { id: "next", x: 5, y: 5 }], {
      canPlace: (_, placedInDrag) => {
        found.push(placedInDrag.at(1, 1));

        return true;
      },
      tilesOf: ({ x, y }) => [
        { x, y },
        { x: x + 1, y },
        { x, y: y + 1 },
        { x: x + 1, y: y + 1 },
      ],
    });

    expect(found).toEqual([undefined, wide]);
  });

  it("skips the things that do not keep the gap before the other rules, and tells the gap of each placed thing", () => {
    const added: number[] = [];
    const checked: number[] = [];
    const { placed, refused, skipped } = placeAlongDrag(row, {
      canPlace: ({ x }) => {
        checked.push(x);

        return x !== 3;
      },
      gap: {
        add: ({ x }) => {
          added.push(x);
        },
        keeps: ({ x }) => x % 3 === 0,
      },
    });

    expect(xsOf(placed)).toEqual([0]);
    expect(xsOf(refused)).toEqual([3]);
    expect(xsOf(skipped)).toEqual([1, 2, 4]);
    expect(checked).toEqual([0, 3]);
    expect(added).toEqual([0]);
  });

  it("puts the first thing down whatever the gap says, and still checks its rules", () => {
    const never = { keeps: () => false };

    expect(
      xsOf(placeAlongDrag(row, { canPlace: () => true, gap: never }).placed),
    ).toEqual([0]);
    expect(
      xsOf(placeAlongDrag(row, { canPlace: () => false, gap: never }).refused),
    ).toEqual([0]);
  });
});

describe("squareAround", () => {
  it("gives the region of the square around a tile", () => {
    expect(squareAround({ x: 5, y: 6 }, 1)).toEqual({
      x1: 4,
      x2: 6,
      y1: 5,
      y2: 7,
    });
  });
});
