import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { drawCallsOf as spriteCallsOf } from "../__mocks__/testSprites";
import { items } from "../data/game/items.json";
import { getSignDisplay } from "./displayedItems";
import { describeEarlyEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { canHold, getHolderKind } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { getHandItems, previewItems } from "./itemPreview";
import { getThingTiles } from "./planThings";
import { planRegionErase } from "./regionErase";
import { renderHeldToContext } from "./renderHeld";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";
import { silhouette } from "./silhouette";
import { getScarecrowMap, getWateredSoilMap } from "./soilMaps";
import { createSpriteList, emptySprite, type ISprite } from "./sprites";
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

  return spriteCallsOf(list).map((call) => call.slice(1));
}

// "black" for the silhouette of a sprite, its colour for a tinted sprite.
const colourOf = ({ colour, recolour }: ISprite) =>
  recolour === silhouette ? "black" : (colour ?? "plain");

// Each draw has its look, the alpha, the source rect and the canvas rect, all
// from the items image.
function onSignDrawsOf(held: IInstalledEquipment, time?: number) {
  const itemsImage = document.createElement("canvas");
  const { list, target } = createSpriteList("plan");

  renderHeldToContext(target, itemsImage, held, signOn(0), { date: 5, time });

  const sprites = list.sprites.filter((sprite) => sprite !== emptySprite);

  expect(sprites.every(({ image }) => image === itemsImage)).toBe(true);

  const draws = spriteCallsOf(sprites).map(([, ...args], index) => [
    colourOf(sprites[index]),
    sprites[index]?.alpha ?? 1,
    ...args,
  ]);

  // A sprite added after the draw shows the alpha that the draw leaves.
  target.add(emptySprite);

  return { alphaAfter: list.sprites.at(-1)?.alpha ?? 1, draws };
}

// Each draw has whether it is from the items image, the alpha and the canvas
// rect.
function signDrawsOf(equipmentId: string) {
  const { alphaAfter, draws } = onSignDrawsOf(heldOn(equipmentId, 5, signTile));

  return {
    alphaAfter,
    draws: draws.map(([fromItems, alpha, ...args]) => [
      fromItems,
      alpha,
      ...args.slice(4),
    ]),
  };
}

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
    ["a ring", "small_glow_ring", true],
    ["a tool", "watering_can", true],
    ["a weapon", "iron_dirk", true],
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
    ["a ring, which is not an object", "amethyst_ring", false],
    ["a tool, which is not an object", "axe", false],
    ["a weapon, which is not an object", "iron_dirk", false],
  ])("tells if an Item Pedestal takes %s", (_, equipmentId, expected) => {
    expect(canHold(pedestalOn(0), thing(equipmentId, pedestalTile, 0))).toBe(
      expected,
    );
  });

  it.each([
    ["a held-only object", "wine", true],
    ["a ring, which is not an object", "amethyst_ring", false],
    ["a tool, which is not an object", "watering_can", false],
    ["a weapon, which is not an object", "iron_dirk", false],
  ])("tells if a table takes %s", (_, equipmentId, expected) => {
    expect(
      canHold(thing("oak_table", signTile, 0), thing(equipmentId, signTile, 0)),
    ).toBe(expected);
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
    [
      "wine",
      "torch",
      "oak_chair",
      "cowboy_hat",
      "amethyst_ring",
      "axe",
      "iron_dirk",
    ].forEach((equipmentId) => {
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

describe("a ring, a tool or a weapon in hand", () => {
  const otherSignTile = { x: 12, y: 20 };

  it.each(["small_glow_ring", "watering_can", "iron_dirk"])(
    "shows %s in the sign under the cursor in the preview, and puts it there with a click",
    (equipmentId) => {
      const plan = planOf(signOn(0));
      const inSign = heldOn(equipmentId, 5, signTile);
      const preview = previewItems({
        currentItems: plan,
        date: 5,
        farmMap: testFarmMap,
        region: cursorOn(signTile),
        selectedItem: inHand(equipmentId),
      });

      expect(preview?.placed).toEqual([inSign]);
      expect(getHandItems(preview).equipment).toEqual(byTile([inSign]));
      expect(
        drag(inHand(equipmentId), cursorOn(signTile), 5, plan)
          .installableEquipment,
      ).toEqual([inSign]);
    },
  );

  it("fills each sign of a drag, and puts nothing on the ground between them (🚫)", () => {
    const check = drag(
      inHand("iron_dirk"),
      { x1: 12, x2: 10, y1: 20, y2: 20 },
      5,
      planOf(signOn(0), thing("sign", otherSignTile, 0)),
    );

    expect(check.installableEquipment).toEqual([
      heldOn("iron_dirk", 5, signTile),
      heldOn("iron_dirk", 5, otherSignTile),
    ]);
    expect(check.blockedTiles).toEqual([{ x: 11, y: 20 }]);
  });

  it("refuses a ring, a tool and a weapon on a table (🚫)", () => {
    ["amethyst_ring", "axe", "iron_dirk"].forEach((equipmentId) => {
      expect(
        drag(
          inHand(equipmentId),
          cursorOn(signTile),
          5,
          planOf(thing("oak_table", signTile, 0)),
        ).installableEquipment,
      ).toEqual([]);
    });
  });

  it("takes the ring first with an erase, and the sign with the next erase", () => {
    const ring = heldOn("amethyst_ring", 3, signTile);
    const plan = planOf(signOn(0), ring);
    const first = planRegionErase(plan, testFarmMap, cursorOn(signTile), 6);
    const second = planRegionErase(
      { ...plan, currentEquipment: first.equipment },
      testFarmMap,
      cursorOn(signTile),
      6,
    );

    expect(first.erasedItems).toEqual([ring]);
    expect(second.erasedItems).toEqual([signOn(0)]);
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
    [
      "a ring in the place of a ring, 2 screen pixels left of an object, then half a pixel up and left by its menu offset",
      "small_glow_ring",
      { height: 12, width: 12, x: 161, y: 312 },
      { height: 12, width: 12, x: 161, y: 313 },
    ],
    [
      "a tool in the place of an object",
      "axe",
      { height: 12, width: 12, x: 162, y: 312 },
      { height: 12, width: 12, x: 162, y: 313 },
    ],
    [
      "a watering can 3 pixels up, by its menu offset",
      "watering_can",
      { height: 12, width: 12, x: 162, y: 309 },
      { height: 12, width: 12, x: 162, y: 310 },
    ],
    [
      "a weapon in the place of an object",
      "claymore",
      { height: 12, width: 12, x: 162, y: 312 },
      { height: 12, width: 12, x: 162, y: 313 },
    ],
    [
      "a dagger up and to the right, by its menu offset",
      "iron_dirk",
      { height: 12, width: 12, x: 164, y: 310 },
      { height: 12, width: 12, x: 164, y: 311 },
    ],
    [
      "a slingshot 0.75 of a pixel up, by its menu offset",
      "slingshot",
      { height: 12, width: 12, x: 162, y: 311 },
      { height: 12, width: 12, x: 162, y: 312 },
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
    const { alphaAfter, draws } = signDrawsOf("parsnip");

    expect(draws).toEqual([
      ["black", 0.45, 162, 313, 12, 12],
      ["plain", 1, 162, 312, 12, 12],
    ]);
    expect(alphaAfter).toBe(1);
  });

  it("moves the item and its black copy by the menu offset of the item", () => {
    expect(signDrawsOf("iron_dirk").draws).toEqual([
      ["black", 0.45, 164, 311, 12, 12],
      ["plain", 1, 164, 310, 12, 12],
    ]);
  });

  it("sorts the thing over the sign, in the row of the sign", () => {
    const [sx, sy, width, height] = items.keg.skins.keg?.icon ?? [];

    expect(drawCallsOf([signOn(0), heldOn("keg", 3, signTile)]).at(-1)).toEqual(
      [sx, sy, width, height, 165, 312, 6, 12],
    );
  });
});

const lookOf = (rect: TSpriteRect | undefined): TSpriteRect => {
  const [x, y] = rect ?? [0, 0];

  return [x, y, 8, 8];
};

const clothesDrawsOf = (held: IInstalledEquipment, time?: number) =>
  onSignDrawsOf(held, time).draws;

describe("a shirt, pants or boots in a sign", () => {
  const shirtSkin = items.shirt.skins.shirt_1001;

  it.each(["shirt", "baggy_pants", "work_boots"])(
    "puts %s in the sign under the cursor",
    (equipmentId) => {
      expect(
        drag(inHand(equipmentId), cursorOn(signTile), 5, planOf(signOn(0)))
          .installableEquipment,
      ).toEqual([heldOn(equipmentId, 5, signTile)]);
    },
  );

  it.each(["oak_table", "item_pedestal"])(
    "refuses a shirt, pants and boots on a %s (🚫)",
    (holderId) => {
      ["shirt", "baggy_pants", "work_boots"].forEach((equipmentId) => {
        expect(
          drag(
            inHand(equipmentId),
            cursorOn(signTile),
            5,
            planOf(thing(holderId, signTile, 0)),
          ).installableEquipment,
        ).toEqual([]);
      });
    },
  );

  it.each([
    [
      "the 8 by 8 front of a shirt at the scale of an object",
      "shirt",
      { height: 6, width: 6, x: 165, y: 315 },
      { height: 6, width: 6, x: 165, y: 316 },
    ],
    [
      "pants at the scale of an object",
      "baggy_pants",
      { height: 12, width: 12, x: 162, y: 312 },
      { height: 12, width: 12, x: 162, y: 313 },
    ],
    [
      "boots half a pixel up and left, by their menu offset",
      "work_boots",
      { height: 12, width: 12, x: 162, y: 312 },
      { height: 12, width: 12, x: 162, y: 312 },
    ],
  ])("draws %s, in the place of an object", (_, equipmentId, front, back) => {
    const held = heldOn(equipmentId, 5, signTile);

    expect(getSignDisplay(held, signTile)).toEqual({
      back,
      front,
      sprite: items[equipmentId].skins[held.skin]?.icon,
    });
  });

  it("draws the black copy of a shirt in 2 passes, its plain front and then its mask front, and then its icon in the colour of no dye", () => {
    const draws = clothesDrawsOf(heldOn("shirt", 5, signTile));
    const back = [165, 316, 6, 6];

    expect(draws).toEqual([
      ["black", 0.45, ...lookOf(shirtSkin?.shirt?.plain), ...back],
      ["black", 0.45, ...lookOf(shirtSkin?.shirt?.mask), ...back],
      ["plain", 1, ...(shirtSkin?.icon ?? []), 165, 315, 6, 6],
    ]);
  });

  it("draws 1 black copy of pants and boots", () => {
    ["baggy_pants", "work_boots"].forEach((equipmentId) => {
      const draws = clothesDrawsOf(heldOn(equipmentId, 5, signTile));

      expect(draws.map(([look, alpha]) => [look, alpha])).toEqual([
        ["black", 0.45],
        ["plain", 1],
      ]);
    });
  });

  it("draws a prismatic shirt with a black copy, and its plain front and its mask front in the colour of the time", () => {
    const prismatic = heldOn("prismatic_shirt", 5, signTile);
    const prismaticSkin = items.prismatic_shirt.skins.prismatic_shirt_1223;
    const draws = clothesDrawsOf(prismatic, 4500);

    expect(draws.map((draw) => draw.slice(0, 2))).toEqual([
      ["black", 0.45],
      ["black", 0.45],
      ["plain", 1],
      [[0, 255, 0], 1],
    ]);
    expect(draws[2]?.slice(2, 6)).toEqual(lookOf(prismaticSkin?.shirt?.plain));
  });

  it("draws prismatic pants from their sprite before the colour, in the colour of the time", () => {
    const prismatic = heldOn("prismatic_pants", 5, signTile);
    const draws = clothesDrawsOf(prismatic, 4500);

    expect(draws.at(-1)?.slice(0, 6)).toEqual([
      [0, 255, 0],
      1,
      ...(items.prismatic_pants.skins.prismatic_pants?.pants?.icon ?? []),
    ]);
  });
});

describe("drawing a thing on an Item Pedestal", () => {
  const shadow = items.item_pedestal.skins.item_pedestal?.pedestal?.heldShadow;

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
