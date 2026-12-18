import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { byTile, cursorOn, planOf, thing } from "../__mocks__/testHolders";
import { drawCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import type { IDragRegion } from "./dragPlacement";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { getFenceMap } from "./farm";
import type { ICurrentItems } from "./itemPlacement";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
import { findEarlyEnd } from "./shownDays";
import { getWateredSoilMap } from "./soilMaps";
import { createSpriteList } from "./sprites";
import { getHeldObjectPlace } from "./tablePlaces";
import { getShownFlames } from "./torchFlame";

// The Oak Table is 2 by 2, so the table at 10, 20 covers x 10-11 and y
// 20-21, with its far tile at 11, 21. The drag goes along row 20 from 8 to
// 13, over the top row of the table.
const tableTile = { x: 10, y: 20 };
const farTile = { x: 11, y: 21 };
const row: IDragRegion = { x1: 8, x2: 13, y1: 20, y2: 20 };
const date = 5;
const table = thing("oak_table", tableTile, 0);

const boxOfTable = [
  { x: 10, y: 20 },
  { x: 11, y: 20 },
  { x: 10, y: 21 },
  { x: 11, y: 21 },
];

const heldOn = (equipmentId: string, skin: string, dateInstalled = date) =>
  thing(equipmentId, tableTile, dateInstalled, { skin, slot: "held" });
const onRow = (equipmentId: string, x: number, dateInstalled = date) =>
  thing(equipmentId, { x, y: 20 }, dateInstalled);

function dragOver(
  [equipmentId, skin]: readonly [string, string],
  region: IDragRegion,
  plan: ICurrentItems,
) {
  return checkEquipmentDrag(
    equipmentForRegion(
      { id: equipmentId, skin, type: "equipment" },
      region,
      date,
    ),
    plan,
    testFarmMap,
  );
}

const placedByX = (check: ReturnType<typeof dragOver>) =>
  check.installableEquipment.toSorted((a, b) => a.x - b.x);

const groundThings = [
  ["torch", "torch"],
  ["spirit_torch", "spirit_torch"],
  ["sprinkler", "sprinkler"],
  ["sprinkler", "iridium_sprinkler"],
  ["fence", "wood_fence"],
  ["fence", "gate"],
  ["flooring", "wood_floor"],
  ["flooring", "gravel_path"],
  ["jack_o_lantern", "jack_o_lantern"],
  ["decorative_pot", "decorative_pot"],
] as const;

describe("a thing of the ground clicked on a table", () => {
  it.each(groundThings)(
    "puts the %s (%s) on the table from any tile of its box, with all the box green",
    (equipmentId, skin) => {
      const check = dragOver(
        [equipmentId, skin],
        cursorOn(farTile),
        planOf(table),
      );

      expect(check.installableEquipment).toEqual([heldOn(equipmentId, skin)]);
      expect(check.freeTiles).toEqual(boxOfTable);
      expect(check.blockedTiles).toEqual([]);
    },
  );

  it.each([
    ["a big craftable", "keg", "keg"],
    ["a mannequin, a big craftable", "mannequin_m", "mannequin_m"],
    ["a hat, which is not an object", "cowboy_hat", "cowboy_hat"],
  ] as const)("refuses %s on a table (🚫), with a red tile", (_, id, skin) => {
    const check = dragOver([id, skin], cursorOn(farTile), planOf(table));

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual([farTile]);
  });

  it("refuses a torch on a table that holds a thing on the day of the click (🚫)", () => {
    const check = dragOver(
      ["torch", "torch"],
      cursorOn(farTile),
      planOf(table, heldOn("wine", "wine", 3)),
    );

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual(boxOfTable);
  });
});

const floorUnder = (x: number) => onRow("flooring", x, 0);

describe("a drag of a floor over a table", () => {
  const floor = ["flooring", "wood_floor"] as const;
  const groundPath = [8, 9, 10, 11, 12, 13].map((x) => onRow("flooring", x));

  it("puts the floor under the table where it has no floor under it", () => {
    const check = dragOver(floor, row, planOf(table));

    expect(placedByX(check)).toEqual(groundPath);
    expect(check.holders.size).toBe(0);
  });

  it("puts 1 floor on the table where it has a floor under it, and no floor on the tile next to it that has one", () => {
    const check = dragOver(
      floor,
      row,
      planOf(table, floorUnder(10), floorUnder(11)),
    );

    expect(placedByX(check)).toEqual([
      groundPath[0],
      groundPath[1],
      heldOn(...floor),
      groundPath[4],
      groundPath[5],
    ]);
    expect([...check.holders.values()]).toEqual([table]);
  });

  it("chooses on each tile of the table, so the floor goes on the table and under its tile with no floor", () => {
    const check = dragOver(floor, row, planOf(table, floorUnder(10)));

    expect(placedByX(check)).toEqual([
      groundPath[0],
      groundPath[1],
      heldOn(...floor),
      groundPath[3],
      groundPath[4],
      groundPath[5],
    ]);
  });

  it("refuses the floor on a table with a floor under it and a thing in it on the day of the drag (🚫)", () => {
    const check = dragOver(
      floor,
      row,
      planOf(table, floorUnder(10), floorUnder(11), heldOn("wine", "wine", 3)),
    );

    expect(placedByX(check)).toEqual([
      groundPath[0],
      groundPath[1],
      groundPath[4],
      groundPath[5],
    ]);
    expect(check.notInstallableEquipment).toEqual([heldOn(...floor)]);
    expect(check.blockedTiles).toEqual(boxOfTable);
  });

  it("puts the floor on a table with a floor under it before a later thing in it, which ends it early (⏳)", () => {
    const plan = planOf(
      table,
      floorUnder(10),
      floorUnder(11),
      heldOn("wine", "wine", 7),
    );
    const held = heldOn(...floor);

    expect(dragOver(floor, row, plan).installableEquipment).toContainEqual(
      held,
    );
    expect(findEarlyEnd(plan, held)?.cause).toMatchObject({
      day: 7,
      reason: "tile",
    });
  });
});

describe("a drag of a thing of the ground over a table", () => {
  it.each([
    ["torch", "torch"],
    ["fence", "wood_fence"],
  ] as const)(
    "puts 1 %s on the table, and the others on the ground beside it",
    (equipmentId, skin) => {
      const check = dragOver([equipmentId, skin], row, planOf(table));

      expect(placedByX(check)).toEqual([
        thing(equipmentId, { x: 8, y: 20 }, date, { skin }),
        thing(equipmentId, { x: 9, y: 20 }, date, { skin }),
        heldOn(equipmentId, skin),
        thing(equipmentId, { x: 12, y: 20 }, date, { skin }),
        thing(equipmentId, { x: 13, y: 20 }, date, { skin }),
      ]);
    },
  );
});

describe("a thing of the ground on a table", () => {
  it("waters nothing as a sprinkler", () => {
    const sprinkler = heldOn("sprinkler", "iridium_sprinkler");
    const onGround = thing("sprinkler", { x: 30, y: 30 }, date, {
      skin: "iridium_sprinkler",
    });

    expect(
      getWateredSoilMap(byTile([onGround]), date, testFarmMap).flat(),
    ).not.toEqual([]);
    expect(
      getWateredSoilMap(byTile([table, sprinkler]), date, testFarmMap).flat(),
    ).toEqual([]);
  });

  it("has no flame as a torch", () => {
    const torchOnGround = onRow("torch", 13);

    expect(getShownFlames(planOf(torchOnGround), date)).not.toEqual([]);
    expect(
      getShownFlames(planOf(table, heldOn("torch", "torch")), date),
    ).toEqual([]);
  });

  it("joins no fence beside it as a fence", () => {
    const fenceMap = getFenceMap(
      byTile([
        table,
        heldOn("fence", "wood_fence"),
        thing("fence", { x: 9, y: 20 }, date, { skin: "wood_fence" }),
      ]),
      date,
    );

    expect(fenceMap[9]?.[20]).toBe("wood_fence");
    expect(fenceMap[10]?.[20]).toBeUndefined();
  });
});

function callsOf(equipment: IInstalledEquipment[]) {
  const { list, target } = createSpriteList("plan");
  const image = {} as CanvasImageSource;

  sortDraws(
    getItemDraws(
      target,
      sameItemImages(image),
      byTile(equipment),
      date,
      () => ({ matureDate: undefined, stageDates: [] }),
    ),
  ).forEach(({ draw }) => {
    draw();
  });

  return drawCallsOf(list).map((call) => call.slice(1));
}

describe("drawing a thing of the ground on a table", () => {
  it.each(groundThings)(
    "draws the shadow and the icon of the %s (%s), and no flame or look of the ground",
    (equipmentId, skin) => {
      const { object, shadow } = getHeldObjectPlace(table);
      const [sx, sy, width, height] = items[equipmentId].skins[skin]?.icon ?? [
        0, 0, 0, 0,
      ];
      const tableCalls = callsOf([table]);
      const calls = callsOf([table, heldOn(equipmentId, skin)]);

      expect(calls.slice(0, tableCalls.length)).toEqual(tableCalls);
      expect(calls.slice(tableCalls.length)).toEqual([
        [
          ...(shadow?.sprite ?? []),
          shadow?.offset.x,
          shadow?.offset.y,
          shadow?.sprite[2],
          shadow?.sprite[3],
        ],
        [sx, sy, width, height, object.x, object.y, width, height],
      ]);
    },
  );
});

// The game draws the icon of an object on a table at 4 screen pixels for each
// sprite pixel, from 32 screen pixels left of the centre of the table's box and
// 85 above it, or 32 above it on a tea table, with no other place for a torch
// (SV › Furniture.draw). The numbers are the game's, in screen pixels.
const gameIconPlace = (centreX: number, centreY: number, up: number) => [
  Math.round((centreX - 32) / 4),
  Math.round((centreY - up) / 4),
];

const iconCall = (holder: IInstalledEquipment, equipmentId: string) =>
  callsOf([holder, heldOn(equipmentId, equipmentId)]).at(-1);

describe("the place of a thing of the ground on a table", () => {
  it.each([
    ["an Oak End Table", "oak_end_table", gameIconPlace(672, 1312, 85)],
    ["an Oak Table", "oak_table", gameIconPlace(704, 1344, 85)],
    ["an Oak Tea-Table", "oak_tea_table", gameIconPlace(704, 1344, 32)],
  ])(
    "draws the icon of a torch and a sprinkler on %s where the game draws Wine",
    (_, tableId, [x, y]) => {
      const holder = thing(tableId, tableTile, 0);

      ["torch", "sprinkler", "wine"].forEach((equipmentId) => {
        const [sx, sy, width, height] = items[equipmentId].skins[equipmentId]
          ?.icon ?? [0, 0, 0, 0];

        expect(iconCall(holder, equipmentId)).toEqual([
          sx,
          sy,
          width,
          height,
          x,
          y,
          width,
          height,
        ]);
      });
    },
  );
});
