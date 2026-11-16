import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  testFlame,
  testPlantParts,
  torchIds,
} from "../__mocks__/testPlantAndFlames";
import { buildings } from "../data/game/buildings.json";
import { items } from "../data/game/items.json";
import { readFarmData, toSavedFarmData } from "../state/farmData";
import { defaultFarmLooks, getDefaultBuildingDraws } from "./defaultBuildings";
import { getItemDraws, renderRugsToContext } from "./renderItems";
import { renderSortedDraws } from "./renderSorted";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

const image = {} as CanvasImageSource;
const images = sameItemImages(image);
const noSchedule = () => ({ matureDate: undefined, stageDates: [] });

function drawsOf(farmItems: IFarmEquipment, time?: number) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;
  const draws = getItemDraws(
    context,
    images,
    farmItems,
    0,
    noSchedule,
    undefined,
    { time },
  );

  draws.forEach(({ draw }) => {
    draw();
  });

  return { calls: drawImage.mock.calls, draws };
}

function installed(
  equipmentId: string,
  x: number,
  y: number,
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    x,
    y,
  };
}

function spriteOf(equipmentId: string) {
  const { skinOrder, skins } = items[equipmentId];
  const sprite = skins[skinOrder[0]]?.sprite;

  if (sprite === undefined) {
    throw new Error(`${equipmentId} has no sprite.`);
  }

  return sprite;
}

describe("getItemDraws with a piece of furniture", () => {
  // The Modern Dining Table at 10, 20 covers x 10-14 and y 20-21.
  const table = installed("modern_dining_table", 10, 20);

  it("draws the sprite with its bottom-left corner on the bottom-left corner of the box", () => {
    const [x, y, width, height] = spriteOf("modern_dining_table");
    const { calls } = drawsOf({ 20: { 10: [table] } });

    expect(calls).toEqual([
      [image, x, y, width, height, 10 * 16, 22 * 16 - height, width, height],
    ]);
  });

  // SV › Furniture.draw sorts a piece 8 pixels of the world over the bottom
  // of its box, and Object.draw a big craftable 24 over the bottom of its
  // tile, plus x ÷ 10^5.
  it("sorts the piece by the bottom of its box, and a 1 by 1 thing by its own tile", () => {
    const keg = installed("keg", 11, 20);
    const { draws } = drawsOf({ 20: { 10: [table], 11: [keg] } });

    expect(draws.map(({ depth }) => depth)).toEqual([
      22 * 16 - 2,
      expect.closeTo(21 * 16 - 6 + 11 / 40),
    ]);
  });

  it("gives no sorted draw for a rug, which draws on the ground", () => {
    const chair = installed("oak_chair", 10, 20);
    const { calls, draws } = drawsOf({
      20: { 10: [installed("wrapper", 10, 20), chair] },
    });

    expect(draws).toHaveLength(1);
    expect(calls.map((call) => call.slice(1, 5))).toEqual([
      spriteOf("oak_chair"),
    ]);
  });
});

function turnSpriteOf(equipmentId: string, turn: number) {
  const sprite = items[equipmentId].skins[equipmentId]?.turns?.[turn]?.sprite;

  if (sprite === undefined) {
    throw new Error(`${equipmentId} has no turn ${turn}.`);
  }

  return sprite;
}

// The calls of the context, with the transforms of a mirrored draw.
function contextCallsOf(farmItems: IFarmEquipment) {
  const calls: unknown[][] = [];
  const record =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push([name, ...args]);
    };
  const context = {
    drawImage: record("drawImage"),
    restore: record("restore"),
    save: record("save"),
    scale: record("scale"),
    translate: record("translate"),
  } as unknown as CanvasRenderingContext2D;
  const draws = getItemDraws(context, images, farmItems, 0, noSchedule);

  draws.forEach(({ draw }) => {
    draw();
  });

  return { calls, draws };
}

// The Oak Bench at 10, 20 covers x 10 and y 20-21 in its side turn, and its
// side sprite is 3 tiles high. The Mahogany Dining Table at 10, 20 covers x
// 10-11 and y 20-23 in its side turn.
const bench = (turn: number) => ({
  ...installed("oak_bench", 10, 20),
  turn,
});

describe("getItemDraws with a turned piece of furniture", () => {
  it("draws the sprite of the turn with its bottom on the bottom of the turned box, so it goes up past the box", () => {
    const sprite = turnSpriteOf("oak_bench", 1);
    const [x, y, width, height] = sprite;
    const { calls, draws } = drawsOf({ 20: { 10: [bench(1)] } });

    expect(height).toBe(48);
    expect(calls).toEqual([
      [image, x, y, width, height, 10 * 16, 22 * 16 - height, width, height],
    ]);
    expect(22 * 16 - height).toBe(19 * 16);
    expect(draws.map(({ depth }) => depth)).toEqual([22 * 16 - 2]);
  });

  it("draws a long table in its turn at the bottom of its 4 rows, and sorts it there", () => {
    const [x, y, width, height] = turnSpriteOf("mahogany_dining_table", 1);
    const table = { ...installed("mahogany_dining_table", 10, 20), turn: 1 };
    const { calls, draws } = drawsOf({ 20: { 10: [table] } });

    expect(calls).toEqual([
      [image, x, y, width, height, 10 * 16, 24 * 16 - height, width, height],
    ]);
    expect(draws.map(({ depth }) => depth)).toEqual([24 * 16 - 2]);
  });

  it("draws a flipped look as its sprite mirrored in the same place", () => {
    const [x, y, width, height] = turnSpriteOf("oak_bench", 3);
    const { calls } = contextCallsOf({ 20: { 10: [bench(3)] } });

    expect(turnSpriteOf("oak_bench", 3)).toEqual(turnSpriteOf("oak_bench", 1));
    expect(calls).toEqual([
      ["save"],
      ["translate", 10 * 16 + width, 22 * 16 - height],
      ["scale", -1, 1],
      ["drawImage", image, x, y, width, height, 0, 0, width, height],
      ["restore"],
    ]);
  });

  it("draws a turn that is not flipped with no mirror", () => {
    const { calls } = contextCallsOf({ 20: { 10: [bench(2)] } });

    expect(calls.map(([name]) => name)).toEqual(["drawImage"]);
    expect(calls[0]?.slice(2, 6)).toEqual(turnSpriteOf("oak_bench", 2));
  });
});

// The source rect and the place of each draw.
const drawnOf = (calls: unknown[][]) =>
  calls.map(([, sx, sy, width, height, dx, dy]) => [
    [sx, sy, width, height],
    [dx, dy],
  ]);

const cactusAt = (parts?: IPlantPartIndexes): IInstalledEquipment => ({
  ...installed("cactus", 10, 20),
  ...(parts === undefined ? {} : { parts }),
});

const torch = installed("plain_torch", 10, 20);

const flameAt = (time: number) =>
  drawnOf(drawsOf({ 20: { 10: [torch] } }, time).calls)[1]?.[0];

describe("getItemDraws with a cactus", () => {
  const { bottom, middle, top } = testPlantParts;

  it("draws the bottom, the middle and the top of its parts, each at its offset from the tile, in 1 draw at the depth of a piece of furniture", () => {
    const { calls, draws } = drawsOf({
      20: { 10: [cactusAt({ bottom: 2, middle: 5, top: 7 })] },
    });

    expect(drawnOf(calls)).toEqual([
      [bottom[2], [160, 320]],
      [middle[5], [159, 312]],
      [top[7], [159, 296]],
    ]);
    expect(draws.map(({ depth }) => depth)).toEqual([21 * 16 - 2]);
  });

  it.each([
    [{ bottom: 16, middle: 5, top: 7 }, [bottom[0], middle[5], top[7]]],
    [{ bottom: 2, middle: 24, top: 7 }, [bottom[2], middle[0], top[7]]],
    [{ bottom: 2, middle: 5, top: 9000 }, [bottom[2], middle[5], top[0]]],
  ])(
    "draws the first part of a kind for a part that the data does not have: %o",
    (parts, sprites) => {
      const { calls } = drawsOf({ 20: { 10: [cactusAt(parts)] } });

      expect(drawnOf(calls).map(([sprite]) => sprite)).toEqual(sprites);
    },
  );

  it("draws a cactus of a saved plan with the parts it was saved with, and the first part of a kind for a number past its parts", () => {
    const cacti = {
      20: {
        10: [cactusAt({ bottom: 15, middle: 23, top: 6 })],
        12: [{ ...cactusAt({ bottom: 16, middle: 24, top: 9000 }), x: 12 }],
      },
    };
    const read = readFarmData(
      JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: cacti,
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints: [],
        }),
      ),
    );

    expect(read?.data.equipment).toEqual(cacti);
    expect(
      drawnOf(drawsOf(read?.data.equipment ?? {}).calls).map(
        ([sprite]) => sprite,
      ),
    ).toEqual([bottom[15], middle[23], top[6], bottom[0], middle[0], top[0]]);
  });

  it("draws the first parts for a cactus with no parts", () => {
    const { calls } = drawsOf({ 20: { 10: [cactusAt()] } });

    expect(drawnOf(calls).map(([sprite]) => sprite)).toEqual([
      bottom[0],
      middle[0],
      top[0],
    ]);
  });
});

describe("getItemDraws with a torch", () => {
  it("draws the first frame of the flame over the sprite when there is no time, at the offset rounded to whole pixels", () => {
    const { calls, draws } = drawsOf({ 20: { 10: [torch] } });

    expect(drawnOf(calls)).toEqual([
      [spriteOf("plain_torch"), [160, 336 - 32]],
      [testFlame.frames[0], [163, 320 - 18]],
    ]);
    expect(draws).toHaveLength(1);
  });

  it.each(torchIds)("draws the flame of %s", (torchId) => {
    const { calls } = drawsOf({ 20: { 10: [installed(torchId, 10, 20)] } });

    expect(drawnOf(calls).at(-1)?.[0]).toEqual(testFlame.frames[0]);
  });

  it("draws the flame frame of the time of the map clock", () => {
    expect([0, 100, 250, 350, 400].map(flameAt)).toEqual([
      testFlame.frames[0],
      testFlame.frames[1],
      testFlame.frames[2],
      testFlame.frames[3],
      testFlame.frames[0],
    ]);
  });
});

// A channel 2 rows high in column 4, with land above row 10 and below row 11.
// SV › Objects.CrabPot.updateOffset moves the top pot 32 pixels of the world
// down, away from the land above, and the bottom pot 42 up. At column 5, the
// land is also on the right, so the bottom pot moves 84 up.
const channel = (x: number) => ({
  10: { [x]: [installed("crab_pot", x, 10)] },
  11: { [x]: [installed("crab_pot", x, 11)] },
});

const depthsOf = (farmItems: IFarmEquipment, water?: IFarmWater) =>
  getItemDraws(
    {} as CanvasRenderingContext2D,
    images,
    farmItems,
    0,
    noSchedule,
    undefined,
    { water: water === undefined ? undefined : { farm: water, image } },
  ).map(({ depth }) => depth);

describe("getItemDraws with crab pots by the shore", () => {
  const farm: IFarmWater = {
    crabPotOffsets: [
      { offset: [0, 8], x: 4, y: 10 },
      { offset: [0, -10.5], x: 4, y: 11 },
      { offset: [-8, 8], x: 5, y: 10 },
      { offset: [-8, -21], x: 5, y: 11 },
    ],
    tints: {},
  };

  // SV › Objects.CrabPot.draw: (y × 64 + directionOffset.Y + x % 4) ÷ 10000.
  it("sorts each pot at the top line of its row, plus its move away from the shore and x % 4 pixels of the world, so the top pot goes in front of the bottom pot", () => {
    expect(depthsOf(channel(4), farm)).toEqual([10 * 16 + 8, 11 * 16 - 10.5]);
    expect(depthsOf(channel(5), farm)).toEqual([
      10 * 16 + 8 + 0.25,
      11 * 16 - 21 + 0.25,
    ]);
  });

  it("sorts a pot at the top line of its row with no farm water, as it draws on its tile", () => {
    expect(depthsOf(channel(5))).toEqual([10 * 16 + 0.25, 11 * 16 + 0.25]);
  });
});

// A rug is the sprite of the item and its tile.
function rugsDrawnOn(equipment: IFarmEquipment, date: number) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;

  renderRugsToContext(context, image, equipment, date);

  return drawImage.mock.calls.map(
    ([, sx, sy, , , dx, dy]) => `${sx},${sy} at ${dx / 16},${dy / 16}`,
  );
}

function rugAt(equipmentId: string, x: number, y: number) {
  const [sx, sy] = spriteOf(equipmentId);

  return `${sx},${sy} at ${x},${y}`;
}

describe("renderRugsToContext", () => {
  it("draws each rug on its tile, from the top row down, and no other thing", () => {
    expect(
      rugsDrawnOn(
        {
          1: { 4: [installed("flooring", 4, 1)] },
          3: { 7: [installed("aluminum_can", 7, 3)] },
          5: { 2: [installed("wrapper", 2, 5), installed("oak_chair", 2, 5)] },
        },
        0,
      ),
    ).toEqual([rugAt("aluminum_can", 7, 3), rugAt("wrapper", 2, 5)]);
  });

  it("draws a rug only on the days that it is on the farm", () => {
    const wrapper = {
      ...installed("wrapper", 2, 5),
      dateDestroyed: 4,
      dateInstalled: 2,
    };

    expect(
      [1, 2, 3, 4].map((date) => rugsDrawnOn({ 5: { 2: [wrapper] } }, date)),
    ).toEqual([[], [rugAt("wrapper", 2, 5)], [rugAt("wrapper", 2, 5)], []]);
  });
});

const buildingsImage = {} as CanvasImageSource;
const rectKey = (rect: readonly number[] | undefined) => rect?.join(",");
const buildingNames = new Map([
  [rectKey(buildings.farmhouse.sprite.sprite), "farmhouse"],
  [rectKey(buildings.farmhouse.sprite.layers?.[0]?.sprite), "mailbox"],
]);

// The names of the draws in the order that they go on the map: the farmhouse,
// its mailbox and each item at its tile.
function drawOrderWithFarmhouse(farmItems: IFarmEquipment) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;

  renderSortedDraws([
    ...getItemDraws(context, images, farmItems, 0, noSchedule),
    ...getDefaultBuildingDraws(
      context,
      buildingsImage,
      testFarmMap,
      "spring",
      defaultFarmLooks,
    ),
  ]);

  return drawImage.mock.calls.flatMap(
    ([source, sx, sy, width, , dx, dy, , height]) => {
      if (source === buildingsImage) {
        const name = buildingNames.get(rectKey([sx, sy, width, height]));

        return name === undefined ? [] : [name];
      }

      return [`item at ${dx / 16},${(dy + height) / 16 - 1}`];
    },
  );
}

describe("the things on the deck of the farmhouse", () => {
  // The farmhouse at 59, 12 is 5 rows high, with its deck at x 60-62 and y
  // 15. The game sorts it 2 rows up from its bottom, at the top of the deck
  // row (Data/Buildings SortTileOffset, SV › Building.draw), and sorts a piece
  // and an item inside their own row (SV › Furniture.draw, Object.draw).
  it("draws a piece and an item on the deck over the house, and a thing in the row above the deck under it", () => {
    expect(
      drawOrderWithFarmhouse({
        14: { 58: [installed("keg", 58, 14)] },
        15: {
          60: [installed("oak_chair", 60, 15)],
          61: [installed("sprinkler", 61, 15)],
        },
      }),
    ).toEqual([
      "item at 58,14",
      "farmhouse",
      "item at 61,15",
      "item at 60,15",
      "mailbox",
    ]);
  });

  it("draws a piece of 3 by 1 that fills the deck over the house", () => {
    expect(
      drawOrderWithFarmhouse({ 15: { 60: [installed("doghouse", 60, 15)] } }),
    ).toEqual(["farmhouse", "item at 60,15", "mailbox"]);
  });

  // The mailbox stands on 68, 16, right of the bottom row of the house, and
  // its top covers 68, 15. The game sorts it on its own, 1 pixel of the world
  // past the bottom of the house (Data/Buildings DrawLayers, SV ›
  // Building.draw).
  it("draws the mailbox over the house and a thing on the tile above it, and under a thing on the tile below it", () => {
    expect(
      drawOrderWithFarmhouse({
        15: { 68: [installed("keg", 68, 15)] },
        17: { 68: [installed("keg", 68, 17)] },
      }),
    ).toEqual(["farmhouse", "item at 68,15", "mailbox", "item at 68,17"]);
  });
});

const grown = () => ({ matureDate: 0, stageDates: [] });

describe("a full-grown tree and the chairs above and below it", () => {
  const treesImage = {} as CanvasImageSource;
  const oak: IPlantedTree = {
    datePlanted: 0,
    treeId: "oak_tree",
    type: "tree",
    x: 5,
    y: 10,
  };

  it("draws the chair on the tile above the tree under it, and the chair on the tile below over it", () => {
    const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
    const context = {
      drawImage,
      restore: vi.fn(),
      save: vi.fn(),
      scale: vi.fn(),
      translate: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    renderSortedDraws(
      getItemDraws(
        context,
        { ...images, trees: treesImage },
        {
          9: { 5: [installed("oak_chair", 5, 9)] },
          10: { 5: [oak] },
          11: { 5: [installed("oak_chair", 5, 11)] },
        },
        0,
        grown,
      ),
    );

    expect(
      drawImage.mock.calls.map(([source, , , , , , dy, , height]) =>
        source === treesImage
          ? "tree"
          : `chair in row ${(dy + height) / 16 - 1}`,
      ),
    ).toEqual(["chair in row 9", "tree", "chair in row 11"]);
  });
});
