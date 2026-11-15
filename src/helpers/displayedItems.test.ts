import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { items } from "../data/game/items.json";
import { getPedestalDisplay, getSignDisplay } from "./displayedItems";
import { describeEarlyEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { canHold, getHolderKind } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { getThingTiles } from "./planThings";
import { planRegionErase } from "./regionErase";
import { renderHeldToContext } from "./renderHeld";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";
import { getScarecrowMap, getWateredSoilMap } from "./soilMaps";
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

// The Wood Sign and the Item Pedestal are 1 by 1. The canvas has 16 pixels
// for each tile, so the top-left pixel of the tile at 10, 20 is 160, 320.
const signTile = { x: 10, y: 20 };
const pedestalTile = { x: 12, y: 20 };
const signOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("sign", signTile, date, more);
const pedestalOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("item_pedestal", pedestalTile, date, more);
const heldOn = (
  equipmentId: string,
  date: number,
  tile: IFarmTile,
  more: Partial<IInstalledEquipment> = {},
) => thing(equipmentId, tile, date, { slot: "held", ...more });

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
  selectedItem: ISelectedItem,
  region: ReturnType<typeof cursorOn>,
  date: number,
  plan: ICurrentItems,
) {
  return checkEquipmentDrag(
    equipmentForRegion(selectedItem, region, date),
    plan,
    testFarmMap,
  );
}

const inHand = (id: string, skin?: string): ISelectedItem => ({
  id,
  ...(skin === undefined ? {} : { skin }),
  type: "equipment",
});

// The Sprinkler pattern has a Sprinkler 5 tiles along the row, so a drag from
// 16 puts one on 11, next to the old one on 10, but for the gap.
const putsSprinklerOn11 = (plan: ICurrentItems) =>
  drag(
    inHand("sprinkler"),
    { x1: 11, x2: 16, y1: 20, y2: 20 },
    5,
    plan,
  ).installableEquipment.some(({ x }) => x === 11);

function drawCallsOf(equipment: IInstalledEquipment[], date = 5) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;
  const image = {} as CanvasImageSource;

  sortDraws(
    getItemDraws(
      context,
      sameItemImages(image),
      byTile(equipment),
      date,
      () => ({ matureDate: undefined, stageDates: [] }),
    ),
  ).forEach(({ draw }) => {
    draw();
  });

  return drawImage.mock.calls.map((call) => call.slice(1));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the signs and the Item Pedestal of the game data", () => {
  it("marks the Wood, the Stone and the Dark Sign as signs and the Item Pedestal as a pedestal with the shadow of a table, but not the Text Sign", () => {
    const skinKinds = items.sign.skinOrder.map((skin) =>
      getHolderKind({ equipmentId: "sign", skin }),
    );

    expect(skinKinds).toEqual(["sign", "sign", "sign", undefined]);
    expect(getHolderKind(pedestalOn(0))).toBe("pedestal");
    expect(items.item_pedestal.skins.item_pedestal?.pedestal).toEqual({
      heldShadow: getTable(thing("oak_table", signTile, 0))?.heldShadow,
    });
  });

  it.each([
    ["a held-only object", "wine", true],
    ["a big craftable", "keg", true],
    ["a 2 by 3 piece of furniture", "oak_table", true],
    ["an object of the ground", "torch", true],
    ["a floor", "flooring", true],
    ["a sign", "sign", true],
    ["a hat", "cowboy_hat", true],
  ])("tells that a sign takes %s", (_, equipmentId, expected) => {
    expect(canHold(signOn(0), thing(equipmentId, signTile, 0))).toBe(expected);
  });

  it.each([
    ["seeds", "parsnip_seeds", true],
    ["a big craftable", "keg", true],
    ["a sprinkler", "sprinkler", true],
    ["a fence", "fence", true],
    ["a sign", "sign", true],
    ["a Wine, which the game makes as a coloured object", "wine", false],
    ["a torch, which the game makes as a Torch", "torch", false],
    ["a piece of furniture", "oak_chair", false],
    ["an Item Pedestal", "item_pedestal", false],
    ["a hat, which is not an object", "cowboy_hat", false],
  ])("tells if an Item Pedestal takes %s", (_, equipmentId, expected) => {
    expect(canHold(pedestalOn(0), thing(equipmentId, pedestalTile, 0))).toBe(
      expected,
    );
  });
});

describe("a thing put in a sign or on an Item Pedestal", () => {
  it("puts any item in the sign under the cursor, on the tile of the sign", () => {
    const check = drag(inHand("keg"), cursorOn(signTile), 5, planOf(signOn(0)));

    expect(check.installableEquipment).toEqual([heldOn("keg", 5, signTile)]);
    expect(check.freeTiles).toEqual([signTile]);
  });

  it("puts a big piece of furniture in a sign, where it takes only the tile of the sign and ends no thing on the tiles next to it", () => {
    const nextSign = thing("sign", { x: 11, y: 20 }, 0);
    const wine = heldOn("wine", 2, { x: 11, y: 20 });
    const [table] = drag(
      inHand("oak_table"),
      cursorOn(signTile),
      5,
      planOf(signOn(0), nextSign, wine),
    ).installableEquipment;

    expect(table).toEqual(heldOn("oak_table", 5, signTile));
    expect(getThingTiles(table)).toEqual([signTile]);
    expect(
      getShownDays(planOf(signOn(0), nextSign, wine, table), wine).lastDay,
    ).toBeUndefined();
  });

  it("fills each sign and pedestal of a drag with 1 thing, and puts the thing on the ground between them", () => {
    const check = drag(
      inHand("keg"),
      { x1: 12, x2: 10, y1: 20, y2: 20 },
      5,
      planOf(signOn(0), pedestalOn(0)),
    );

    expect(check.installableEquipment).toEqual([
      heldOn("keg", 5, signTile),
      thing("keg", { x: 11, y: 20 }, 5),
      heldOn("keg", 5, pedestalTile),
    ]);
  });

  it("puts a hat in the held slot of a sign, but not on a Text Sign (🚫)", () => {
    const textSign = signOn(0, { skin: "text_sign" });

    expect(
      drag(inHand("cowboy_hat"), cursorOn(signTile), 5, planOf(signOn(0)))
        .installableEquipment,
    ).toEqual([heldOn("cowboy_hat", 5, signTile)]);
    expect(
      drag(inHand("cowboy_hat"), cursorOn(signTile), 5, planOf(textSign))
        .installableEquipment,
    ).toEqual([]);
  });

  it("refuses on an Item Pedestal an item that it does not take (🚫)", () => {
    ["wine", "torch", "oak_chair", "cowboy_hat"].forEach((equipmentId) => {
      const check = drag(
        inHand(equipmentId),
        cursorOn(pedestalTile),
        5,
        planOf(pedestalOn(0)),
      );

      expect(check.installableEquipment).toEqual([]);
      expect(check.blockedTiles).toEqual([pedestalTile]);
    });
  });

  it("refuses a thing in a sign that has a thing in it on the day of the click (🚫)", () => {
    expect(
      drag(
        inHand("keg"),
        cursorOn(signTile),
        5,
        planOf(signOn(0), heldOn("wine", 3, signTile)),
      ).installableEquipment,
    ).toEqual([]);
  });

  it("puts a thing in a sign before a later thing in it, which ends it early on its start day (⏳)", () => {
    const plan = planOf(signOn(0), heldOn("wine", 7, signTile));
    const [keg] = drag(
      inHand("keg"),
      cursorOn(signTile),
      3,
      plan,
    ).installableEquipment;
    const earlyEnd = findEarlyEnd(plan, keg);

    expect(keg).toEqual(heldOn("keg", 3, signTile));
    expect(earlyEnd?.cause).toMatchObject({ day: 7, reason: "tile" });
  });

  it("ends the thing on the day that its sign or its pedestal goes, with a ⏳ line that names the holder", () => {
    const plan = planOf(
      signOn(0, { dateDestroyed: 10 }),
      pedestalOn(0, { dateDestroyed: 12 }),
    );
    const [inSign, onPedestal] = drag(
      inHand("keg"),
      { x1: 12, x2: 10, y1: 20, y2: 20 },
      5,
      plan,
    ).installableEquipment.filter(({ slot }) => slot !== undefined);
    const lines = (held: IInstalledEquipment) => {
      const earlyEnd = findEarlyEnd(plan, held);

      return describeEarlyEnds([held], earlyEnd ? [earlyEnd] : [], 5);
    };

    expect(lines(inSign)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "📦", text: "Its sign goes" },
    ]);
    expect(lines(onPedestal)).toEqual([
      { icon: "📦", text: "Ends on Sp 13" },
      { icon: "📦", text: "Its pedestal goes" },
    ]);
  });

  it("takes the thing first with an erase, and the sign with the next erase", () => {
    const keg = heldOn("keg", 3, signTile);
    const plan = planOf(signOn(0), keg);
    const first = planRegionErase(plan, testFarmMap, cursorOn(signTile), 6);
    const second = planRegionErase(
      { ...plan, currentEquipment: first.equipment },
      testFarmMap,
      cursorOn(signTile),
      6,
    );

    expect(first.erasedItems).toEqual([keg]);
    expect(second.erasedItems).toEqual([signOn(0)]);
  });

  it("makes a sprinkler or a scarecrow in a holder an item that waters nothing and keeps no crows away", () => {
    const onGround = byTile([
      thing("sprinkler", signTile, 3),
      thing("scarecrow", pedestalTile, 3),
    ]);
    const held = byTile([
      signOn(0),
      heldOn("sprinkler", 3, signTile),
      pedestalOn(0),
      heldOn("scarecrow", 3, pedestalTile),
    ]);

    expect(getWateredSoilMap(onGround, 5, testFarmMap).flat()).not.toEqual([]);
    expect(getScarecrowMap(onGround, 5, testFarmMap).flat()).not.toEqual([]);
    expect(getWateredSoilMap(held, 5, testFarmMap).flat()).toEqual([]);
    expect(getScarecrowMap(held, 5, testFarmMap).flat()).toEqual([]);
  });

  it("keeps no new sprinkler away with a sprinkler in a holder", () => {
    expect(putsSprinklerOn11(planOf(thing("sprinkler", signTile, 0)))).toBe(
      false,
    );
    expect(
      putsSprinklerOn11(planOf(signOn(0), heldOn("sprinkler", 0, signTile))),
    ).toBe(true);
  });
});

describe("drawing a thing in a sign", () => {
  it.each([
    [
      "an object at 0.75, with its black copy 1 pixel lower",
      "wine",
      { height: 12, width: 12, x: 162, y: 312 },
      { height: 12, width: 12, x: 162, y: 313 },
    ],
    [
      "a big craftable at half the scale of an object, with no black copy",
      "keg",
      { height: 12, width: 6, x: 165, y: 312 },
      undefined,
    ],
    [
      "a piece of 1 by 2 tiles at the menu scale of 2 of the game",
      "oak_chair",
      { height: 12, width: 6, x: 165, y: 312 },
      { height: 12, width: 6, x: 165, y: 313 },
    ],
    [
      "a piece of 2 by 3 tiles at the menu scale of 1 of the game",
      "oak_table",
      { height: 9, width: 6, x: 165, y: 314 },
      { height: 9, width: 6, x: 165, y: 315 },
    ],
    [
      "the front of a hat at 0.75 of the scale of an object, with its black copy 1 pixel lower",
      "cowboy_hat",
      { height: 11, width: 11, x: 163, y: 312 },
      { height: 11, width: 11, x: 163, y: 313 },
    ],
  ])("draws %s, at whole pixels", (_, equipmentId, front, back) => {
    const display = getSignDisplay(heldOn(equipmentId, 5, signTile), signTile);

    expect(display).toEqual({
      ...(back === undefined ? {} : { back }),
      front,
      sprite: items[equipmentId].skins[equipmentId]?.icon,
    });
  });

  it("draws the icon of the item, the look of a Text Sign with text", () => {
    const textSign = heldOn("sign", 5, signTile, { skin: "text_sign" });

    expect(getSignDisplay(textSign, signTile)?.sprite).toEqual(
      items.sign.skins.text_sign?.textSprite,
    );
  });

  it("draws the black copy from the black silhouette of the items image at 0.45 alpha, then the item over it", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    const itemsImage = document.createElement("canvas");
    const context = { globalAlpha: 1 } as CanvasRenderingContext2D;
    const draws: unknown[][] = [];

    context.drawImage = vi.fn((...args: unknown[]) => {
      draws.push([
        args[0] === itemsImage,
        context.globalAlpha,
        ...args.slice(5),
      ]);
    });

    renderHeldToContext(
      context,
      itemsImage,
      heldOn("parsnip", 5, signTile),
      signOn(0),
      { date: 5 },
    );

    expect(draws).toEqual([
      [false, 0.45, 162, 313, 12, 12],
      [true, 1, 162, 312, 12, 12],
    ]);
    expect(context.globalAlpha).toBe(1);
  });

  it("sorts the thing over the sign, in the row of the sign", () => {
    const [sx, sy, width, height] = items.keg.skins.keg?.icon ?? [];

    expect(drawCallsOf([signOn(0), heldOn("keg", 3, signTile)]).at(-1)).toEqual(
      [sx, sy, width, height, 165, 312, 6, 12],
    );
  });
});

describe("drawing a thing on an Item Pedestal", () => {
  const shadow = items.item_pedestal.skins.item_pedestal?.pedestal?.heldShadow;

  it("draws an object 1.2 tiles up, on the shadow of the game, at whole pixels", () => {
    expect(
      getPedestalDisplay(
        heldOn("parsnip_seeds", 5, pedestalTile),
        pedestalOn(0),
      ),
    ).toEqual({
      object: {
        offset: { x: 192, y: 301 },
        sprite: items.parsnip_seeds.skins.parsnip_seeds?.icon,
      },
      shadow: { offset: { x: 194, y: 312 }, sprite: shadow },
    });
  });

  it("draws a big craftable 1 tile higher, with no shadow", () => {
    expect(
      getPedestalDisplay(heldOn("keg", 5, pedestalTile), pedestalOn(0)),
    ).toEqual({
      object: { offset: { x: 192, y: 285 }, sprite: items.keg.skins.keg?.icon },
    });
  });

  it("draws the shadow, then the object, over the pedestal", () => {
    const [sx, sy, width, height] =
      items.parsnip_seeds.skins.parsnip_seeds?.icon ?? [];

    expect(
      drawCallsOf([
        pedestalOn(0),
        heldOn("parsnip_seeds", 3, pedestalTile),
      ]).slice(-2),
    ).toEqual([
      [...(shadow ?? []), 194, 312, 12, 7],
      [sx, sy, width, height, 192, 301, width, height],
    ]);
  });
});
