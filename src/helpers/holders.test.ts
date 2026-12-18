import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { drawCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { describeEarlyEnds, describeEraseEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { canHold, isHeldOnlyItem } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { previewItems } from "./itemPreview";
import { isRugThing } from "./planThings";
import { planRegionErase } from "./regionErase";
import { previewErase } from "./renderErase";
import { getItemDraws } from "./renderItems";
import { getItemMarks } from "./renderSelection";
import { sortDraws } from "./renderSorted";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";
import { createSpriteList } from "./sprites";
import { getTable } from "./tablePlaces";

function thing(
  equipmentId: string,
  { x, y }: IFarmTile,
  dateInstalled: number,
  more: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin: items[equipmentId].skinOrder[0],
    type: "equipment",
    x,
    y,
    ...more,
  };
}

// The Oak Table is 2 by 2, so the table at 10, 20 covers x 10-11 and y
// 20-21, with its far tile at 11, 21.
const tableTile = { x: 10, y: 20 };
const farTile = { x: 11, y: 21 };
const tableOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("oak_table", tableTile, date, more);
const heldOn = (equipmentId: string, date: number, tile = tableTile) =>
  thing(equipmentId, tile, date, { slot: "held" });
const wineOn = (date: number) => heldOn("wine", date);

function byTile(equipment: readonly IInstalledEquipment[]) {
  const byRow: IFarmEquipment = {};

  equipment.forEach((installed) => {
    byRow[installed.y] = {
      ...byRow[installed.y],
      [installed.x]: [...(byRow[installed.y]?.[installed.x] ?? []), installed],
    };
  });

  return byRow;
}

function planOf(...equipment: IInstalledEquipment[]): IPlanThings {
  return {
    currentBuildings: [],
    currentCrops: {},
    currentEquipment: byTile(equipment),
    farmMap: testFarmMap,
  };
}

const cursorOn = ({ x, y }: IFarmTile) => ({ x1: x, x2: x, y1: y, y2: y });

function drag(
  equipmentId: string,
  region: ReturnType<typeof cursorOn>,
  date: number,
  plan: ICurrentItems,
) {
  return checkEquipmentDrag(
    equipmentForRegion({ id: equipmentId, type: "equipment" }, region, date),
    plan,
    testFarmMap,
  );
}

const boxOf = ({ x, y }: IFarmTile, width: number, height: number) =>
  Array.from({ length: height }, (_, dy) =>
    Array.from({ length: width }, (__, dx) => ({ x: x + dx, y: y + dy })),
  ).flat();

function eraseOn(plan: ICurrentItems, tile: IFarmTile, date: number) {
  const erase = planRegionErase(plan, testFarmMap, cursorOn(tile), date);

  return {
    plan: { ...plan, currentEquipment: erase.equipment },
    taken: erase.erasedItems,
  };
}

function drawsOf(equipment: IInstalledEquipment[], date = 5) {
  const { list, target } = createSpriteList("plan");
  const image = {} as CanvasImageSource;
  const draws = getItemDraws(
    target,
    sameItemImages(image),
    byTile(equipment),
    date,
    () => ({ matureDate: undefined, stageDates: [] }),
  );

  sortDraws(draws).forEach(({ draw }) => {
    draw();
  });

  return { calls: drawCallsOf(list).map((call) => call.slice(1)), draws };
}

describe("the held-only objects and the tables of the game data", () => {
  it("flags the small objects that the game does not leave on the ground as held-only, and not the things that go on the ground", () => {
    const heldOnlyIds = Object.keys(items).filter(isHeldOnlyItem);

    expect(heldOnlyIds.length).toBeGreaterThan(600);
    expect(heldOnlyIds).toEqual(
      expect.arrayContaining(["wine", "jelly", "parsnip_seeds", "honey"]),
    );
    expect(
      ["torch", "sprinkler", "keg", "oak_chair", "flooring"].filter(
        isHeldOnlyItem,
      ),
    ).toEqual([]);
  });

  it("marks the tables, the tea tables to draw what they hold low, all with the shadow of the game", () => {
    const shadow = getTable(tableOn(0))?.heldShadow;

    expect(shadow?.slice(2)).toEqual([12, 7]);
    expect(getTable(thing("oak_tea_table", tableTile, 0))).toEqual({
      heldLow: true,
      heldShadow: shadow,
    });
    expect(getTable(thing("modern_dining_table", tableTile, 0))).toEqual({
      heldShadow: shadow,
    });
    expect(getTable(thing("oak_chair", tableTile, 0))).toBeUndefined();
  });

  it.each<[string, Partial<IInstalledEquipment>, boolean]>([
    ["a held-only object", { equipmentId: "wine", skin: "wine" }, true],
    ["a 1 by 1 piece", { equipmentId: "oak_chair", skin: "oak_chair" }, true],
    ["a 1 by 1 rug", { equipmentId: "wrapper", skin: "wrapper" }, true],
    [
      "a torch, which the game makes as a Torch",
      { equipmentId: "torch", skin: "torch" },
      true,
    ],
    [
      "a Spirit Torch",
      { equipmentId: "spirit_torch", skin: "spirit_torch" },
      true,
    ],
    [
      "a sprinkler",
      { equipmentId: "sprinkler", skin: "iridium_sprinkler" },
      true,
    ],
    ["a fence", { equipmentId: "fence", skin: "wood_fence" }, true],
    ["a gate", { equipmentId: "fence", skin: "gate" }, true],
    ["a floor", { equipmentId: "flooring", skin: "gravel_path" }, true],
    [
      "an object of the ground",
      { equipmentId: "jack_o_lantern", skin: "jack_o_lantern" },
      true,
    ],
    ["a big craftable", { equipmentId: "keg", skin: "keg" }, false],
    [
      "a mannequin, which is a big craftable",
      { equipmentId: "mannequin_m", skin: "mannequin_m" },
      false,
    ],
    [
      "a hat, which is not an object",
      { equipmentId: "cowboy_hat", skin: "cowboy_hat" },
      false,
    ],
    ["a 2 by 2 piece", { equipmentId: "oak_table", skin: "oak_table" }, false],
    [
      "a piece that is 1 by 2 in its turn",
      { equipmentId: "coffee_table", skin: "coffee_table", turn: 1 },
      false,
    ],
  ])("tells if a table can hold %s", (_, held, expected) => {
    expect(canHold(tableOn(0), { ...wineOn(0), ...held })).toBe(expected);
  });
});

describe("a thing put in a table", () => {
  it("goes in the table under the cursor from any tile of its box, kept on the top-left tile, with all the box green", () => {
    const check = drag("wine", cursorOn(farTile), 5, planOf(tableOn(0)));

    expect(check.installableEquipment).toEqual([wineOn(5)]);
    expect(check.freeTiles).toEqual(boxOf(tableTile, 2, 2));
    expect(check.blockedTiles).toEqual([]);
  });

  it("refuses a held-only object on the ground, and over a table that comes later (🚫)", () => {
    const ground = drag("wine", cursorOn({ x: 30, y: 30 }), 5, planOf());
    const laterTable = drag("wine", cursorOn(tableTile), 5, planOf(tableOn(8)));

    expect(ground.installableEquipment).toEqual([]);
    expect(ground.blockedTiles).toEqual([{ x: 30, y: 30 }]);
    expect(laterTable.installableEquipment).toEqual([]);
  });

  it("fills each table in the box of a drag with 1 thing, also a 5 by 2 table, and refuses the ground between them", () => {
    const endTable = thing("oak_end_table", { x: 10, y: 20 }, 0);
    const oakTable = thing("oak_table", { x: 12, y: 20 }, 0);
    const diningTable = thing("modern_dining_table", { x: 15, y: 20 }, 0);
    const check = drag(
      "wine",
      { x1: 19, x2: 10, y1: 21, y2: 20 },
      5,
      planOf(endTable, oakTable, diningTable),
    );

    expect(check.installableEquipment).toEqual([
      heldOn("wine", 5, endTable),
      heldOn("wine", 5, oakTable),
      heldOn("wine", 5, diningTable),
    ]);
    expect(check.blockedTiles).toEqual(
      expect.arrayContaining([
        { x: 11, y: 20 },
        { x: 14, y: 21 },
        { x: 10, y: 21 },
      ]),
    );
    expect(check.blockedTiles).toHaveLength(5);
  });

  it("refuses a thing in a table that has a thing in it on the day of the click (🚫), with all the box red", () => {
    const check = drag(
      "jelly",
      cursorOn(tableTile),
      5,
      planOf(tableOn(0), wineOn(3)),
    );

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual(boxOf(tableTile, 2, 2));
  });

  it("puts a thing in a table before a later thing in it, which ends it early on its start day (⏳)", () => {
    const plan = planOf(tableOn(0), wineOn(7));
    const [jelly] = drag(
      "jelly",
      cursorOn(farTile),
      3,
      plan,
    ).installableEquipment;
    const earlyEnd = findEarlyEnd(plan, jelly);

    expect(jelly).toEqual(heldOn("jelly", 3));
    expect(
      getShownDays(planOf(tableOn(0), wineOn(7), jelly), jelly).lastDay,
    ).toBe(6);
    expect(earlyEnd?.cause).toMatchObject({ day: 7, reason: "tile" });
    expect(describeEarlyEnds([jelly], earlyEnd ? [earlyEnd] : [], 3)).toEqual([
      { icon: "📦", text: "Ends on Sp 8" },
      { icon: "📦", text: "A Wine is here" },
    ]);
  });

  it("gives the green and the amber marks of a thing in a table all the box, over the table and under the thing", () => {
    const preview = previewItems({
      currentItems: planOf(tableOn(0, { dateDestroyed: 9 })),
      date: 5,
      farmMap: testFarmMap,
      region: cursorOn(tableTile),
      selectedItem: { id: "wine", type: "equipment" },
    });

    expect(getItemMarks(preview)).toEqual(
      boxOf(tableTile, 2, 2).map((tile) => ({
        colour: "amber",
        depth: "top",
        tile,
      })),
    );
    expect(
      getItemMarks(
        previewItems({
          currentItems: planOf(tableOn(0)),
          date: 5,
          farmMap: testFarmMap,
          region: cursorOn(tableTile),
          selectedItem: { id: "wine", type: "equipment" },
        }),
      ),
    ).toEqual(
      boxOf(tableTile, 2, 2).map((tile) => ({
        colour: "green",
        depth: { depth: 22 * 16 + 0.25, layer: "held" },
        place: "under",
        tile,
      })),
    );
  });
});

describe("a thing in a table that goes", () => {
  it("ends on the day of the erase of its table, with a ⏳ line that its table goes", () => {
    const plan = planOf(tableOn(0, { dateDestroyed: 10 }));
    const [wine] = drag(
      "wine",
      cursorOn(tableTile),
      5,
      plan,
    ).installableEquipment;
    const earlyEnd = findEarlyEnd(plan, wine);

    expect(earlyEnd?.cause).toMatchObject({ day: 10, reason: "holder" });
    expect(
      getShownDays(planOf(tableOn(0, { dateDestroyed: 10 }), wine), wine),
    ).toEqual({ firstDay: 5, lastDay: 9 });
    expect(describeEarlyEnds([wine], earlyEnd ? [earlyEnd] : [], 5)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "🪑", text: "Its table goes" },
    ]);
  });

  it("ends on the day that a later thing ends its table (⏳)", () => {
    const laterTable = thing("oak_table", farTile, 12);
    const wine = wineOn(5);

    expect(getShownDays(planOf(tableOn(0), wine, laterTable), wine)).toEqual({
      firstDay: 5,
      lastDay: 11,
    });
  });

  it("groups the ends of a drag by the tables that go", () => {
    const plan = planOf(tableOn(0, { dateDestroyed: 10 }));
    const preview = previewItems({
      currentItems: plan,
      date: 5,
      farmMap: testFarmMap,
      region: cursorOn(tableTile),
      selectedItem: { id: "wine", type: "equipment" },
    });
    const wines = [wineOn(5), heldOn("wine", 5, { x: 30, y: 30 })];

    expect(preview?.earlyEnds.map(({ tiles }) => tiles)).toEqual([
      boxOf(tableTile, 2, 2),
    ]);
    expect(describeEarlyEnds(wines, preview?.earlyEnds ?? [], 5)).toEqual([
      { icon: "⏳", text: "1 of 2 items ends early" },
      { icon: "🪑", text: "Its table goes · Sp 11 · 1 Wine" },
    ]);
  });

  it("never shows with no table on its start day", () => {
    const wine = wineOn(5);

    expect(
      getShownDays(planOf(tableOn(0, { dateDestroyed: 4 }), wine), wine),
    ).toEqual({ firstDay: 5, lastDay: 3 });
    expect(getShownDays(planOf(wine), wine)).toEqual({
      firstDay: 5,
      lastDay: 4,
    });
  });

  it("never shows in a table that does not take it, such as a keg of a file made by hand", () => {
    const keg = heldOn("keg", 5);

    expect(getShownDays(planOf(tableOn(0), keg), keg)).toEqual({
      firstDay: 5,
      lastDay: 4,
    });
    expect(drawsOf([tableOn(0), keg]).draws).toHaveLength(1);
  });
});

describe("a 1 by 1 piece of furniture and a table", () => {
  it("goes on a table that is there on its start day, and on the ground with no table", () => {
    const onTable = drag("oak_chair", cursorOn(farTile), 5, planOf(tableOn(0)));
    const onGround = drag("oak_chair", cursorOn(farTile), 5, planOf());

    expect(onTable.installableEquipment).toEqual([heldOn("oak_chair", 5)]);
    expect(onGround.installableEquipment).toEqual([
      thing("oak_chair", farTile, 5),
    ]);
  });

  it("puts a 1 by 1 rug on a table that is there on its start day, off the ground", () => {
    const [rug] = drag(
      "wrapper",
      cursorOn(tableTile),
      5,
      planOf(tableOn(0)),
    ).installableEquipment;

    expect(rug).toEqual(heldOn("wrapper", 5));
    expect(isRugThing(rug)).toBe(false);
  });

  it("keeps a rug that is there first under a later table, which goes on it", () => {
    const rug = thing("wrapper", tableTile, 0);
    const [table] = drag(
      "oak_table",
      cursorOn(tableTile),
      5,
      planOf(rug),
    ).installableEquipment;
    const plan = planOf(rug, table);

    expect(table).toEqual(tableOn(5));
    expect(getShownDays(plan, rug).lastDay).toBeUndefined();
    expect(getShownDays(plan, table).lastDay).toBeUndefined();
  });

  it("refuses a big craftable, a hat and a piece bigger than 1 by 1 on a table (🚫)", () => {
    expect(
      drag("keg", cursorOn(tableTile), 5, planOf(tableOn(0)))
        .installableEquipment,
    ).toEqual([]);
    expect(
      drag("cowboy_hat", cursorOn(tableTile), 5, planOf(tableOn(0)))
        .installableEquipment,
    ).toEqual([]);
    expect(
      drag("oak_bench", cursorOn(tableTile), 5, planOf(tableOn(0)))
        .installableEquipment,
    ).toEqual([]);
  });
});

describe("an erase on a table with a thing in it", () => {
  it("takes the thing first, from any tile of the table, and the table with the next erase", () => {
    const first = eraseOn(planOf(tableOn(0), wineOn(3)), farTile, 6);
    const second = eraseOn(first.plan, farTile, 6);

    expect(first.taken).toEqual([wineOn(3)]);
    expect(first.plan.currentEquipment[20][10]).toEqual([
      tableOn(0),
      { ...wineOn(3), dateDestroyed: 6 },
    ]);
    expect(second.taken).toEqual([tableOn(0)]);
  });

  it("shows only the thing as going: its red sprite, and red tiles on the box of the table", () => {
    const preview = previewErase(
      planOf(tableOn(0), wineOn(3)),
      testFarmMap,
      6,
      cursorOn(farTile),
      { id: "pick-axe", type: "tool" },
    );

    expect(preview?.goneItems).toEqual([wineOn(3)]);
    expect(preview?.goneTiles).toEqual(boxOf(tableTile, 2, 2));
    expect(preview?.emptyTiles).toEqual([]);
  });

  it("ends a thing that starts later in the table that it takes (⏳), with amber tiles on the box of the table and a red table, and takes the thing out of the plan", () => {
    const plan = planOf(tableOn(0), wineOn(12));
    const erase = planRegionErase(plan, testFarmMap, cursorOn(farTile), 6);
    const preview = previewErase(plan, testFarmMap, 6, cursorOn(farTile), {
      id: "pick-axe",
      type: "tool",
    });

    expect(erase.erasedItems).toEqual([tableOn(0)]);
    expect(erase.ends).toEqual([
      { holder: tableOn(0), reason: "holder", thing: wineOn(12) },
    ]);
    expect(erase.equipment[20][10]).toEqual([tableOn(0, { dateDestroyed: 6 })]);
    expect(describeEraseEnds(erase.ends)).toEqual([
      { icon: "🗑️", text: "A Wine is removed" },
      { icon: "🪑", text: "Its table goes" },
    ]);
    expect(preview?.goneItems).toEqual([tableOn(0)]);
    expect(preview?.goneTiles).toEqual([]);
    expect(preview?.endTiles).toEqual(boxOf(tableTile, 2, 2));
  });
});

describe("drawing a thing in a table", () => {
  const shadow = getTable(tableOn(0))?.heldShadow;

  // SV › Furniture.draw: the table sorts 8 pixels of the world over the
  // bottom of its box, and the thing on it 1 pixel past it.
  it("sorts the thing just past the bottom line of its table, over the table and the items of that row", () => {
    const keg = thing("keg", { x: 12, y: 21 }, 0);
    const { calls, draws } = drawsOf([tableOn(0), wineOn(3), keg]);
    const [sx, sy, width, height] = items.wine.skins.wine?.sprite ?? [];

    expect(draws.map(({ depth, layer }) => [layer, depth])).toEqual([
      ["item", 22 * 16 - 2],
      ["held", 22 * 16 + 0.25],
      ["item", 22 * 16 - 6 + 12 / 40],
    ]);
    expect(calls.slice(-2)).toEqual([
      [...(shadow ?? []), 170, 325, 12, 7],
      [sx, sy, width, height, 168, 315, width, height],
    ]);
  });

  it("draws a 1 by 1 piece with the bottom of its sprite at the bottom of its box, with no shadow", () => {
    const { calls } = drawsOf([
      thing("oak_end_table", tableTile, 0),
      heldOn("oak_chair", 3),
    ]);
    const [sx, sy, width, height] = items.oak_chair.skins.oak_chair?.sprite ?? [
      0, 0, 0, 0,
    ];

    expect(calls.at(-1)).toEqual([
      sx,
      sy,
      width,
      height,
      160,
      308 + 16 - height,
      width,
      height,
    ]);
    expect(calls).toHaveLength(2);
  });

  it("draws no thing on a day with no table", () => {
    expect(
      drawsOf([tableOn(0, { dateDestroyed: 4 }), wineOn(3)]).draws,
    ).toEqual([]);
  });
});
