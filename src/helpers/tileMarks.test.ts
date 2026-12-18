import { drawCallsOf } from "../__mocks__/testSprites";
import { sortDraws, type TSortedLayer } from "./renderSorted";
import { createSpriteList } from "./sprites";
import { inRegion } from "./tallSprites";
import {
  getFadeTiles,
  getMarkDraws,
  getRowMarkDepth,
  type IDepthMark,
  type IHighlightImages,
  type ITopMark,
  type TTileMark,
} from "./tileMarks";

function image(name: string) {
  const element = document.createElement("img");

  element.alt = name;

  return element;
}

const images: IHighlightImages = {
  amber: image("amber"),
  green: image("green"),
  grey: image("grey"),
  red: image("red"),
};

function mockTarget() {
  const { list, target } = createSpriteList("plan");
  const drawn = () =>
    drawCallsOf(list).map(
      ([source, , , , , x, y]) =>
        `${(source as HTMLImageElement).alt} ${x / 16},${y / 16}`,
    );

  return { drawn, target };
}

const greenOn = (x: number, y: number): IDepthMark => ({
  colour: "green",
  depth: getRowMarkDepth(y),
  place: "under",
  tile: { x, y },
});

const topOn = (colour: ITopMark["colour"], x: number, y: number): ITopMark => ({
  colour,
  depth: "top",
  tile: { x, y },
});

describe("getMarkDraws", () => {
  it("draws the marks of 1 depth in 1 sorted draw, with their place", () => {
    const { drawn, target } = mockTarget();
    const { sorted } = getMarkDraws(target, images, [
      greenOn(1, 5),
      greenOn(2, 5),
      greenOn(1, 6),
      { ...greenOn(3, 5), colour: "red", place: "over" },
    ]);

    expect(
      sorted.map(({ depth, layer, place }) => ({ depth, layer, place })),
    ).toEqual([
      { ...getRowMarkDepth(5), place: "under" },
      { ...getRowMarkDepth(6), place: "under" },
      { ...getRowMarkDepth(5), place: "over" },
    ]);

    sorted[0].draw();

    expect(drawn()).toEqual(["green 1,5", "green 2,5"]);
  });

  it("draws the marks of the floors on the ground: under the floors, or over all of the ground", () => {
    const { drawn, target } = mockTarget();
    const draws = getMarkDraws(target, images, [
      { ...greenOn(1, 1), depth: "floor" },
      { ...greenOn(2, 1), colour: "red", depth: "floor", place: "over" },
    ]);

    draws.drawUnderFloors();
    draws.drawOverGround();

    expect(draws.sorted).toEqual([]);
    expect(drawn()).toEqual(["green 1,1", "red 2,1"]);
  });

  it("draws the marks of the rugs on the ground: under the rugs, or over all of the ground, and not under the floors", () => {
    const { drawn, target } = mockTarget();
    const draws = getMarkDraws(target, images, [
      { ...greenOn(1, 1), depth: "rug" },
      { ...greenOn(2, 1), colour: "red", depth: "rug", place: "over" },
      { ...greenOn(3, 1), depth: "floor" },
    ]);

    draws.drawUnderRugs();

    expect(drawn()).toEqual(["green 1,1"]);

    draws.drawUnderFloors();
    draws.drawOverGround();

    expect(draws.sorted).toEqual([]);
    expect(drawn()).toEqual(["green 1,1", "green 3,1", "red 2,1"]);
  });

  it("draws the marks at the top only in drawOverAll, and not in the sort or on the ground", () => {
    const { drawn, target } = mockTarget();
    const draws = getMarkDraws(target, images, [
      topOn("red", 1, 1),
      topOn("amber", 2, 1),
      topOn("grey", 4, 1),
      greenOn(3, 1),
    ]);

    draws.drawUnderFloors();
    draws.drawUnderRugs();
    draws.drawOverGround();

    expect(drawn()).toEqual([]);
    expect(draws.sorted.map(({ depth }) => depth)).toEqual([
      getRowMarkDepth(1).depth,
    ]);

    draws.drawOverAll();

    expect(drawn()).toEqual(["red 1,1", "amber 2,1", "grey 4,1"]);
  });
});

const named = (name: string, depth: number, layer: TSortedLayer) => ({
  depth,
  draw: () => undefined,
  layer,
  name,
});

describe("getRowMarkDepth", () => {
  it("puts a mark of a row over the things that sort on the top line of the row, and under the things of the row", () => {
    const sorted = sortDraws([
      named("blade of row 5", 5 * 16 + 0.0045, "item"),
      { ...named("mark of row 5", 0, "item"), ...getRowMarkDepth(5) },
      named("front of row 4", 5 * 16, "front"),
      named("farmhouse", 5 * 16, "building"),
      named("small tree of row 4", 5 * 16, "item"),
    ]);

    expect(
      sorted.map((sortedDraw) =>
        "name" in sortedDraw ? sortedDraw.name : undefined,
      ),
    ).toEqual([
      "small tree of row 4",
      "farmhouse",
      "front of row 4",
      "mark of row 5",
      "blade of row 5",
    ]);
  });
});

describe("getFadeTiles", () => {
  it("gives the marked tiles, and not the other tiles of the cursor", () => {
    const isMarked = getFadeTiles(
      [greenOn(4, 4), greenOn(5, 5)],
      inRegion({ x1: 0, x2: 9, y1: 0, y2: 9 }),
    );

    expect([isMarked?.(4, 4), isMarked?.(5, 5), isMarked?.(4, 5)]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it("gives the tiles of the marks at each depth, also on the ground and at the top", () => {
    const marks: TTileMark[] = [
      greenOn(1, 1),
      { ...greenOn(2, 1), depth: "floor" },
      topOn("red", 3, 1),
    ];
    const isMarked = getFadeTiles(marks, undefined);

    expect([1, 2, 3, 4].map((x) => isMarked?.(x, 1))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it("gives the tiles of the cursor when there are no marks", () => {
    const fadeTiles = getFadeTiles(
      [],
      inRegion({ x1: 2, x2: 3, y1: 2, y2: 2 }),
    );

    expect([fadeTiles?.(3, 2), fadeTiles?.(3, 3)]).toEqual([true, false]);
    expect(getFadeTiles([], undefined)).toBeUndefined();
  });
});
