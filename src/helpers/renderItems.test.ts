import { testFarmMap } from "../__mocks__/testFarmMap";
import { buildings } from "../data/game/buildings.json";
import { items } from "../data/game/items.json";
import { defaultFarmLooks, getDefaultBuildingDraws } from "./defaultBuildings";
import { getItemDraws, renderRugsToContext } from "./renderItems";
import { renderSortedDraws } from "./renderSorted";

const image = {} as CanvasImageSource;
const images = { crops: image, fences: image, items: image, trees: image };
const noSchedule = () => ({ matureDate: undefined, stageDates: [] });

function drawsOf(farmItems: IFarmEquipment) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;
  const draws = getItemDraws(context, images, farmItems, 0, noSchedule);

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

  it("sorts the piece by the bottom row of its box, and a 1 by 1 thing by its own row", () => {
    const keg = installed("keg", 11, 20);
    const { draws } = drawsOf({ 20: { 10: [table], 11: [keg] } });

    expect(draws.map(({ row }) => row)).toEqual([21, 20]);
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
      "item at 60,15",
      "item at 61,15",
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
