import { byTile, planBush } from "../__helpers__/bushes";
import { drawCallsOf } from "../__mocks__/testSprites";
import { bushes as bushKinds } from "../data/game/bushes.json";
import { isBushFlipped } from "./bushes";
import { drawBushShadows, getBushDraw } from "./renderBushes";
import { type ISortedDraw, renderSortedDraws } from "./renderSorted";
import { createSpriteList, type ISpriteList } from "./sprites";
import { isTallSpriteFaded, isTallSpriteFadedBy } from "./tallSprites";
import { getFadeTiles, type TTileMark } from "./tileMarks";

const image = document.createElement("img");

const placesOf = (list: ISpriteList) =>
  list.sprites.map(({ flipX, x, y }) => ({ flipX, x, y }));

function findTile(flipped: boolean) {
  const x = Array.from({ length: 64 }, (_, index) => index).find(
    (candidate) => isBushFlipped({ x: candidate, y: 30 }) === flipped,
  );

  if (x === undefined) {
    throw new Error("No tile has this flip");
  }

  return { x, y: 30 };
}

const spring = 0;
const winter = 84;

const cursorOn = (x: number, y: number) => ({ x1: x, x2: x, y1: y, y2: y });

function namedDraw(
  order: string[],
  name: string,
  draw: Omit<ISortedDraw, "draw">,
): ISortedDraw {
  return {
    ...draw,
    draw: () => {
      order.push(name);
    },
  };
}

const drawOf = (bush: IPlantedBush, date = spring) =>
  getBushDraw(createSpriteList("plan").target, image, bush, date);

describe("getBushDraw", () => {
  it("draws the look of the season at the offset of the export, with no berries", () => {
    const bush = planBush("medium", findTile(false));
    const { list, target } = createSpriteList("plan");

    getBushDraw(target, image, bush, winter).draw();

    expect(drawCallsOf(list)).toEqual([
      [
        image,
        ...(bushKinds.medium.sprite.seasons?.winter ?? []),
        bush.x * 16,
        bush.y * 16 - 32,
        32,
        48,
      ],
    ]);
    expect(list.sprites[0].flipX).toBeUndefined();
  });

  it("flips a bush by its tile, the same way on each draw", () => {
    const bush = planBush("small", findTile(true));
    const { list, target } = createSpriteList("plan");

    getBushDraw(target, image, bush, spring).draw();
    getBushDraw(target, image, bush, spring).draw();

    expect(placesOf(list)).toEqual([
      { flipX: true, x: bush.x * 16, y: bush.y * 16 - 16 },
      { flipX: true, x: bush.x * 16, y: bush.y * 16 - 16 },
    ]);
  });

  // SV › Bush.draw: 48 pixels of the world under the middle of the tile, less
  // x ÷ 10^6.
  it("sorts after its whole row, also the Front tiles, and under the next row", () => {
    const order: string[] = [];
    const bushDraw = {
      ...drawOf(planBush("small", { x: 5, y: 9 })),
      layer: "item" as const,
    };

    renderSortedDraws([
      namedDraw(order, "keg below", { depth: 11 * 16 - 6, layer: "item" }),
      namedDraw(order, "bush", bushDraw),
      namedDraw(order, "front", { depth: 10 * 16, layer: "front" }),
      namedDraw(order, "building", { depth: 10 * 16, layer: "building" }),
      namedDraw(order, "chair", { depth: 10 * 16 - 2, layer: "item" }),
    ]);

    expect(bushDraw.depth).toBeCloseTo(9 * 16 + 20 - 5 / 400);
    expect(order).toEqual(["chair", "building", "front", "bush", "keg below"]);
  });

  it("sorts the left one of 2 bushes in a row over the right one", () => {
    const left = planBush("medium", { x: 4, y: 9 });

    expect(drawOf(left).depth).toBeGreaterThan(drawOf({ ...left, x: 6 }).depth);
  });

  it("fades when the cursor is behind it, and not when it is on its footprint", () => {
    const { tall } = drawOf(planBush("large", { x: 5, y: 9 }));

    expect(tall).toEqual({
      base: { height: 1, width: 3, x: 5, y: 9 },
      drawn: { height: 48, width: 48, x: 80, y: 112 },
    });
    expect(tall && isTallSpriteFaded(tall, cursorOn(6, 8))).toBe(true);
    expect(tall && isTallSpriteFaded(tall, cursorOn(7, 9))).toBe(false);
  });

  it("does not fade for a mark on its footprint at any depth, and fades for a mark behind it", () => {
    const { tall } = drawOf(planBush("large", { x: 5, y: 9 }));
    const isFadedBy = (depth: TTileMark["depth"], y = 9) => {
      const tile = { x: 6, y };
      const fadeTiles = getFadeTiles(
        [
          depth === "top"
            ? { colour: "red", depth, tile }
            : { colour: "red", depth, place: "over", tile },
        ],
        undefined,
      );

      return (
        tall !== undefined &&
        fadeTiles !== undefined &&
        isTallSpriteFadedBy(tall, fadeTiles)
      );
    };

    expect([
      isFadedBy("top"),
      isFadedBy("floor"),
      isFadedBy({ depth: 9 * 16, layer: "item" }),
      isFadedBy({ depth: 9 * 16 + 20, layer: "building" }),
    ]).toEqual([false, false, false, false]);
    expect(isFadedBy("top", 8)).toBe(true);
  });
});

describe("drawBushShadows", () => {
  it("draws the shadow of each bush on the farm on the date, with the flip of the bush, but not under a Front tile", () => {
    const flipped = planBush("medium", findTile(true));
    const hidden = planBush(
      "small",
      { x: 2, y: 2 },
      { destroyable: false, noShadow: true },
    );
    const erased = planBush("small", { x: 2, y: 5 }, { dateDestroyed: 3 });
    const { list, target } = createSpriteList("plan");

    drawBushShadows(
      target,
      image,
      byTile<TPlantedItem>([flipped, hidden, erased]),
      3,
    );

    const { offset, sprite } = bushKinds.medium.shadow;
    const x = flipped.x * 16 + offset.x;
    const y = flipped.y * 16 + offset.y;

    expect(drawCallsOf(list)).toEqual([
      [image, ...sprite, x, y, sprite[2], sprite[3]],
    ]);
    expect(placesOf(list)).toEqual([{ flipX: true, x, y }]);
  });
});
