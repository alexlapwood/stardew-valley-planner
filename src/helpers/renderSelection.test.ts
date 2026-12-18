import { drawCallsOf } from "../__mocks__/testSprites";
import type { IItemPreview } from "./itemPreview";
import { drawBlockerTiles, getItemMarks } from "./renderSelection";
import { createSpriteList } from "./sprites";
import { getRowMarkDepth, type IHighlightImages } from "./tileMarks";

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

const appleOn = (x: number, y: number): IPlantedTree => ({
  datePlanted: 0,
  treeId: "apple",
  type: "tree",
  x,
  y,
});

const thingOn = (
  equipmentId: string,
  skin: string,
  x: number,
): IInstalledEquipment => ({
  dateInstalled: 0,
  equipmentId,
  skin,
  type: "equipment",
  x,
  y: 4,
});

function makePreview(overrides: Partial<IItemPreview>): IItemPreview {
  return {
    blocked: [],
    blockerTiles: [],
    earlyEnds: [],
    gapTiles: [],
    placed: [],
    placedTiles: [],
    refused: [],
    refusedTiles: [],
    ...overrides,
  };
}

// The apple at 10, 10 is blocked by the things at 9, 9 and 11, 11.
const blockedApple = {
  blocked: [appleOn(10, 10)],
  blockerTiles: [
    { x: 11, y: 11 },
    { x: 9, y: 9 },
  ],
  placed: [appleOn(10, 10)],
  placedTiles: [appleOn(10, 10)],
};

describe("drawBlockerTiles", () => {
  it("draws 1 amber tile on each blocker", () => {
    const { drawn, target } = mockTarget();

    drawBlockerTiles(target, images, makePreview(blockedApple));

    expect(drawn()).toEqual(["amber 11,11", "amber 9,9"]);
  });

  it("draws 2 amber tiles on a blocker tile that is also red, and 1 on the others", () => {
    const { drawn, target } = mockTarget();

    drawBlockerTiles(
      target,
      images,
      makePreview({
        ...blockedApple,
        refused: [appleOn(11, 11)],
        refusedTiles: [appleOn(11, 11)],
      }),
    );

    expect(drawn()).toEqual(["amber 11,11", "amber 9,9", "amber 11,11"]);
  });

  it("draws nothing with no blockers, also on the red tiles", () => {
    const { drawn, target } = mockTarget();

    drawBlockerTiles(target, images, undefined);
    drawBlockerTiles(
      target,
      images,
      makePreview({ refused: [appleOn(1, 1)], refusedTiles: [appleOn(1, 1)] }),
    );

    expect(drawn()).toEqual([]);
  });
});

describe("getItemMarks", () => {
  it("puts the green tile of a rug under the rugs, of a floor under the floors, and of another thing at its row", () => {
    const things = [
      thingOn("wrapper", "wrapper", 1),
      thingOn("flooring", "wood_floor", 2),
      thingOn("oak_chair", "oak_chair", 3),
    ];

    expect(
      getItemMarks(makePreview({ placed: things, placedTiles: things })).map(
        ({ depth }) => depth,
      ),
    ).toEqual(["rug", "floor", getRowMarkDepth(4)]);
  });

  // SV › ItemPedestal.draw sorts the pedestal 2 pixels of the world over the
  // top line of its tile.
  it("puts the green tile of an Item Pedestal at the depth of the pedestal, which is over the top of its row", () => {
    const pedestal = thingOn("item_pedestal", "item_pedestal", 3);

    expect(
      getItemMarks(
        makePreview({ placed: [pedestal], placedTiles: [pedestal] }),
      ).map(({ depth }) => depth),
    ).toEqual([{ depth: 4 * 16 - 0.5, layer: "item" }]);
  });

  // SV › Objects.CrabPot.draw sorts a pot at the top line of its row, plus
  // its move away from the shore and x % 4 pixels of the world.
  it("puts the green tile of a crab pot that moves up from the shore at the depth of the pot, and of a pot that moves down at its row", () => {
    const pots = [3, 4].map((x) => thingOn("crab_pot", "crab_pot", x));
    const water: IFarmWater = {
      crabPotOffsets: [
        { offset: [0, -10.5], x: 3, y: 4 },
        { offset: [0, 8], x: 4, y: 4 },
      ],
      tints: {},
    };

    expect(
      getItemMarks(makePreview({ placed: pots, placedTiles: pots }), water).map(
        ({ depth }) => depth,
      ),
    ).toEqual([
      { depth: 4 * 16 - 10.5 + 0.75, layer: "item" },
      getRowMarkDepth(4),
    ]);
  });

  it("puts each green tile of a turned piece at the bottom row of its turned box", () => {
    // The Oak Bench at 3, 4 covers y 4-5 in its side turn.
    const bench = { ...thingOn("oak_bench", "oak_bench", 3), turn: 1 };

    expect(
      getItemMarks(
        makePreview({
          placed: [bench],
          placedTiles: [
            { x: 3, y: 4 },
            { x: 3, y: 5 },
          ],
        }),
      ).map(({ depth }) => depth),
    ).toEqual([getRowMarkDepth(5), getRowMarkDepth(5)]);
  });

  it("keeps 1 amber mark for a blocked tree and 1 red mark for a refused tile, and gives no mark to a blocker", () => {
    expect(
      getItemMarks(
        makePreview({
          ...blockedApple,
          refused: [appleOn(11, 11)],
          refusedTiles: [appleOn(11, 11)],
        }),
      ),
    ).toEqual([
      { colour: "amber", depth: "top", tile: appleOn(10, 10) },
      { colour: "red", depth: "top", tile: appleOn(11, 11) },
    ]);
  });

  it("puts a grey mark, as an empty erase tile has, under the things of the row of each gap tile, and no red mark there", () => {
    const sprinkler = thingOn("sprinkler", "sprinkler", 0);

    expect(
      getItemMarks(
        makePreview({
          gapTiles: [{ x: 1, y: 4 }],
          placed: [sprinkler],
          placedTiles: [sprinkler],
        }),
      ),
    ).toEqual([
      {
        colour: "grey",
        depth: getRowMarkDepth(4),
        place: "under",
        tile: { x: 1, y: 4 },
      },
      {
        colour: "green",
        depth: getRowMarkDepth(4),
        place: "under",
        tile: sprinkler,
      },
    ]);
  });
});
