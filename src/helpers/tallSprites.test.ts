import { testFarmMap } from "../__mocks__/testFarmMap";
import { drawSprite } from "./atlas";
import { getDefaultBuildingDraws } from "./defaultBuildings";
import type { ISortedDraw } from "./renderSorted";
import { createSpriteList, type TSpriteImage } from "./sprites";
import {
  fadedAlpha,
  fadeTallSprites,
  getTreeTallSprite,
  inRegion,
  isTallSpriteFaded,
  isTallSpriteFadedBy,
  type ITallSprite,
} from "./tallSprites";
import { getFadeTiles, type TTileMark } from "./tileMarks";

// A mature fruit tree on tile 10, 10: 3 tiles wide and 5 tall, over the rows
// above its trunk.
const fruitTree = getTreeTallSprite(10, {
  height: 80,
  width: 48,
  x: 9 * 16,
  y: 6 * 16,
});

const cursorOn = (x: number, y: number) => ({ x1: x, x2: x, y1: y, y2: y });

function reachingUp(pixels: number): ITallSprite {
  return {
    base: { height: 1, width: 1, x: 3, y: 3 },
    drawn: { height: 16 + pixels, width: 16, x: 3 * 16, y: 3 * 16 - pixels },
  };
}

const [farmhouse, greenhouse, petBowl, shippingBin] = getDefaultBuildingDraws(
  createSpriteList("plan").target,
  document.createElement("canvas"),
  testFarmMap,
  "spring",
  { greenhouse: "broken", house: "upgrade_0", petBowl: "pet_bowl" },
);

function isBuildingFaded(draw: ISortedDraw, x: number, y: number) {
  return isTallSpriteFaded(draw.tall as ITallSprite, cursorOn(x, y));
}

function recordAlpha() {
  const { list, target } = createSpriteList("plan");
  const names = new Map<TSpriteImage, string>();
  const draw = (name: string, tall?: ITallSprite): ISortedDraw => {
    const image = document.createElement("canvas");

    names.set(image, name);

    return {
      depth: 11 * 16,
      draw: () => {
        drawSprite(target, image, [0, 0, 16, 16], 0, 0);
      },
      layer: "item",
      tall,
    };
  };
  const alphas = () =>
    Object.fromEntries(
      list.sprites.map(({ alpha = 1, image }): [string, number] => [
        String(names.get(image)),
        alpha,
      ]),
    );

  return { alphas, draw, target };
}

describe("getTreeTallSprite", () => {
  it("makes the whole trunk row under the sprite the base", () => {
    expect(fruitTree.base).toEqual({ height: 1, width: 3, x: 9, y: 10 });
  });
});

describe("isTallSpriteFaded", () => {
  it.each([
    ["on the leaves above the trunk", 10, 8],
    ["on the top-left of the crown", 9, 6],
    ["on the top-right of the crown", 11, 6],
    ["on the left of the row above the trunk", 9, 9],
    ["on the right of the row above the trunk", 11, 9],
  ])("fades a tree with the cursor %s", (_, x, y) => {
    expect(isTallSpriteFaded(fruitTree, cursorOn(x, y))).toBe(true);
  });

  it.each([
    ["on its trunk", 10, 10],
    ["left of the trunk, under the crown", 9, 10],
    ["right of the trunk, under the crown", 11, 10],
    ["above the crown", 10, 5],
    ["below the trunk", 10, 11],
    ["left of the crown", 8, 8],
    ["right of the crown", 12, 8],
  ])("does not fade a tree with the cursor %s", (_, x, y) => {
    expect(isTallSpriteFaded(fruitTree, cursorOn(x, y))).toBe(false);
  });

  it("does not fade with no cursor", () => {
    expect(isTallSpriteFaded(fruitTree, undefined)).toBe(false);
  });

  it("fades a tree when a tile of the drag is on the leaves, also when the drag covers the trunk", () => {
    expect(
      isTallSpriteFaded(fruitTree, { x1: 10, x2: 10, y1: 12, y2: 9 }),
    ).toBe(true);
    expect(isTallSpriteFaded(fruitTree, { x1: 0, x2: 30, y1: 0, y2: 30 })).toBe(
      true,
    );
  });

  it("does not fade a tree when the drag covers only its trunk under the sprite", () => {
    expect(
      isTallSpriteFaded(fruitTree, { x1: 10, x2: 10, y1: 10, y2: 14 }),
    ).toBe(false);
  });

  it("does not fade a tree when the drag covers only its trunk row", () => {
    expect(
      isTallSpriteFaded(fruitTree, { x1: 4, x2: 16, y1: 10, y2: 10 }),
    ).toBe(false);
  });

  it("counts a tile only when the sprite covers the middle of the tile", () => {
    expect(isTallSpriteFaded(reachingUp(8), cursorOn(3, 2))).toBe(true);
    expect(isTallSpriteFaded(reachingUp(7), cursorOn(3, 2))).toBe(false);
    expect(isTallSpriteFaded(reachingUp(8), cursorOn(3, 1))).toBe(false);
  });

  describe("on the fixed buildings", () => {
    const { farmhouse: spot } = testFarmMap.spots;

    it("draws the farmhouse over the rows above its footprint", () => {
      expect(farmhouse.tall?.base).toEqual(spot);
      expect(farmhouse.tall?.drawn.y).toBeLessThan(spot.y * 16);
    });

    it("fades the farmhouse with the cursor on its roof above the footprint", () => {
      expect(isBuildingFaded(farmhouse, spot.x + 4, spot.y - 1)).toBe(true);
    });

    // The house sprite is 9 tiles high, 4 over its footprint, and 1 tile
    // wider on the left (SV › Building.UpdateTransparency).
    it("fades the farmhouse only over its footprint columns, from the top of its sprite to the row above its footprint", () => {
      const columns = [-1, 0, 8, 9].map((dx) =>
        isBuildingFaded(farmhouse, spot.x + dx, spot.y - 1),
      );
      const rows = [-5, -4, -1, 0].map((dy) =>
        isBuildingFaded(farmhouse, spot.x + 4, spot.y + dy),
      );

      expect(columns).toEqual([false, true, true, false]);
      expect(rows).toEqual([false, true, true, false]);
    });

    it("does not fade the farmhouse with the cursor 1 column left of its footprint, under the side of its sprite", () => {
      expect(
        isBuildingFaded(farmhouse, spot.x - 1, spot.y + spot.height - 1),
      ).toBe(false);
      expect(isBuildingFaded(farmhouse, spot.x - 1, spot.y - 1)).toBe(false);
    });

    it("does not fade the farmhouse with the cursor on its footprint", () => {
      expect(
        isBuildingFaded(farmhouse, spot.x + 4, spot.y + spot.height - 1),
      ).toBe(false);
    });

    it("does not fade the farmhouse with the cursor in front of its door, where its sprite goes 2 pixels into the tile", () => {
      expect(isBuildingFaded(farmhouse, spot.x + 5, spot.y + spot.height)).toBe(
        false,
      );
    });

    it("fades the greenhouse and the shipping bin above their footprints, and never the pet bowl", () => {
      const {
        greenhouse: greenhouseSpot,
        petBowl: petBowlSpot,
        shippingBin: binSpot,
      } = testFarmMap.spots;

      expect(
        isBuildingFaded(greenhouse, greenhouseSpot.x, greenhouseSpot.y - 1),
      ).toBe(true);
      expect(isBuildingFaded(shippingBin, binSpot.x, binSpot.y - 1)).toBe(true);
      expect(
        [-1, 0, 1, 2].flatMap((dy) =>
          [-1, 0, 1, 2].map((dx) =>
            isBuildingFaded(petBowl, petBowlSpot.x + dx, petBowlSpot.y + dy),
          ),
        ),
      ).not.toContain(true);
    });
  });
});

function markOn(x: number, y: number, depth: TTileMark["depth"]): TTileMark {
  const tile = { x, y };

  return depth === "top"
    ? { colour: "red", depth, tile }
    : { colour: "red", depth, place: "over", tile };
}

function isFadedByMark(tall: ITallSprite, mark: TTileMark) {
  const fadeTiles = getFadeTiles([mark], undefined);

  return fadeTiles !== undefined && isTallSpriteFadedBy(tall, fadeTiles);
}

const markDepths: TTileMark["depth"][] = [
  "floor",
  "top",
  { depth: 1 * 16, layer: "item" },
  { depth: 4 * 16, layer: "building" },
  { depth: 3 * 16 + 20, layer: "item" },
];

describe("isTallSpriteFadedBy", () => {
  // A coop at 1, 1, 6 by 3 tiles. Its roof is over the 3 rows above its
  // footprint.
  const coopSprite: ITallSprite = {
    base: { height: 3, width: 6, x: 1, y: 1 },
    drawn: { height: 4 * 16 + 8, width: 96, x: 16, y: -48 },
  };

  it("does not fade a building for a mark on its footprint, on any row and at any depth", () => {
    expect(
      [1, 2, 3].flatMap((y) =>
        markDepths.map((depth) =>
          isFadedByMark(coopSprite, markOn(3, y, depth)),
        ),
      ),
    ).not.toContain(true);
  });

  it("fades a building for a mark behind its roof, at any depth", () => {
    expect(
      markDepths.map((depth) => isFadedByMark(coopSprite, markOn(3, 0, depth))),
    ).not.toContain(false);
  });

  it("does not fade a building for the cursor alone on its footprint", () => {
    expect(isTallSpriteFadedBy(coopSprite, inRegion(cursorOn(3, 2)))).toBe(
      false,
    );
  });

  it("does not fade a tree for a mark on its trunk row, and fades it for a mark behind its leaves", () => {
    expect(isFadedByMark(fruitTree, markOn(9, 10, "floor"))).toBe(false);
    expect(isFadedByMark(fruitTree, markOn(9, 10, "top"))).toBe(false);
    expect(isFadedByMark(fruitTree, markOn(10, 8, "top"))).toBe(true);
  });
});

describe("fadeTallSprites", () => {
  it("draws a faded sprite at the faded alpha, and puts the alpha back for the next draws", () => {
    const { alphas, draw, target } = recordAlpha();

    fadeTallSprites(
      target,
      [draw("crop"), draw("tree", fruitTree), draw("after")],
      inRegion(cursorOn(10, 8)),
    ).forEach((sortedDraw) => {
      sortedDraw.draw();
    });
    draw("end").draw();

    expect(alphas()).toEqual({
      after: 1,
      crop: 1,
      end: 1,
      tree: fadedAlpha,
    });
  });

  it("keeps the draws when there is no cursor", () => {
    const { draw, target } = recordAlpha();
    const draws = [draw("tree", fruitTree)];

    expect(fadeTallSprites(target, draws, undefined)).toBe(draws);
  });

  it("uses the sprite's own faded draw when it has one, and the plain draw when it is not faded", () => {
    const { alphas, draw, target } = recordAlpha();
    const calls: string[] = [];
    const ownFade = {
      ...draw("tree", fruitTree),
      draw: () => {
        calls.push("draw");
      },
      fadedDraw: () => {
        calls.push("fadedDraw");
      },
    };

    fadeTallSprites(target, [ownFade], inRegion(cursorOn(10, 8)))[0].draw();
    fadeTallSprites(target, [ownFade], inRegion(cursorOn(30, 30)))[0].draw();
    draw("end").draw();

    expect(calls).toEqual(["fadedDraw", "draw"]);
    expect(alphas()).toEqual({ end: 1 });
  });

  it("keeps the sort place of a faded sprite", () => {
    const { draw, target } = recordAlpha();
    const [faded] = fadeTallSprites(
      target,
      [draw("tree", fruitTree)],
      inRegion(cursorOn(10, 8)),
    );

    expect(faded).toMatchObject({
      depth: 11 * 16,
      layer: "item",
      tall: fruitTree,
    });
  });
});
