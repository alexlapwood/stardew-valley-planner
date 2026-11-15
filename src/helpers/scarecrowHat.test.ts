import { sameItemImages } from "../__helpers__/itemImages";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { describeEarlyEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { canHold, getHolderKind, getSlotFor, isHeldOnlyItem } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { planRegionErase } from "./regionErase";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
import { getScarecrowHatPieces } from "./scarecrowHat";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";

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

// Rarecrow #126 is a 1 by 1 big craftable with a sprite of 16 by 32. The
// canvas has 16 pixels for each tile, so the top-left pixel of the tile at
// 10, 20 is 160, 320, and the top of the sprite is 1 tile higher, at 304.
const crowTile = { x: 10, y: 20 };
const rarecrowOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("scarecrow", crowTile, date, { skin: "rarecrow_126", ...more });
const hatOn = (equipmentId: string, date: number, tile = crowTile) =>
  thing(equipmentId, tile, date, { slot: "hat" });

const hatIds = Object.keys(items).filter(
  (itemId) => items[itemId].kind === "hat",
);

afterEach(() => {
  vi.restoreAllMocks();
});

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

function drawsOf(equipment: IInstalledEquipment[], date = 5, time?: number) {
  const drawImage = vi.fn<CanvasRenderingContext2D["drawImage"]>();
  const context = { drawImage } as unknown as CanvasRenderingContext2D;
  const image = {} as CanvasImageSource;
  const draws = getItemDraws(
    context,
    sameItemImages(image),
    byTile(equipment),
    date,
    () => ({ matureDate: undefined, stageDates: [] }),
    undefined,
    { time },
  );

  sortDraws(draws).forEach(({ draw }) => {
    draw();
  });

  return {
    calls: drawImage.mock.calls.map((call) => call.slice(1)),
    draws,
    images: drawImage.mock.calls.map(([source]) => source),
    itemsImage: image,
  };
}

describe("the hats and the scarecrows of the game data", () => {
  it("has all 122 hats of the game as held-only hats with a 20 by 20 front look", () => {
    const skins = hatIds.flatMap((itemId) =>
      items[itemId].skinOrder.map((skin) => items[itemId].skins[skin]),
    );

    expect(skins).toHaveLength(122);
    expect(hatIds.filter((itemId) => !isHeldOnlyItem(itemId))).toEqual([]);
    expect(
      skins.filter(
        (skin) => skin?.icon[2] !== 20 || skin.icon[3] !== 20 || !skin.heldOnly,
      ),
    ).toEqual([]);
    expect(items.party_hat.skinOrder).toHaveLength(3);
  });

  it("makes only Rarecrow #126 of the scarecrows a holder, which wears a hat", () => {
    const holderSkins = items.scarecrow.skinOrder.filter(
      (skin) => getHolderKind({ equipmentId: "scarecrow", skin }) !== undefined,
    );

    expect(holderSkins).toEqual(["rarecrow_126"]);
    expect(getHolderKind(rarecrowOn(0))).toBe("scarecrow");
  });

  it.each([
    ["a hat", "cowboy_hat", true],
    ["a held-only object", "wine", false],
    ["a big craftable", "keg", false],
    ["a scarecrow", "scarecrow", false],
  ])("tells if Rarecrow #126 takes %s", (_, equipmentId, expected) => {
    expect(canHold(rarecrowOn(0), thing(equipmentId, crowTile, 0))).toBe(
      expected,
    );
  });

  it.each<[string, IInstalledEquipment, THeldSlot | undefined]>([
    ["Rarecrow #126, in its hat slot", rarecrowOn(0), "hat"],
    ["a sign, as its held item", thing("sign", crowTile, 0), "held"],
    ["no table", thing("oak_table", crowTile, 0), undefined],
    ["no Item Pedestal", thing("item_pedestal", crowTile, 0), undefined],
    [
      "no Text Sign",
      thing("sign", crowTile, 0, { skin: "text_sign" }),
      undefined,
    ],
    ["no other scarecrow", thing("scarecrow", crowTile, 0), undefined],
  ])("puts a hat in %s", (_, holder, slot) => {
    expect(getSlotFor(holder, thing("cowboy_hat", crowTile, 0))).toBe(slot);
  });
});

describe("a hat put on Rarecrow #126", () => {
  it("goes in the hat slot of the Rarecrow under the cursor, on the tile of the Rarecrow", () => {
    const check = drag(
      "cowboy_hat",
      cursorOn(crowTile),
      5,
      planOf(rarecrowOn(0)),
    );

    expect(check.installableEquipment).toEqual([hatOn("cowboy_hat", 5)]);
    expect(check.freeTiles).toEqual([crowTile]);
  });

  it("refuses a hat on the ground and on another scarecrow (🚫)", () => {
    const ground = drag("cowboy_hat", cursorOn(crowTile), 5, planOf());
    const scarecrow = drag(
      "cowboy_hat",
      cursorOn(crowTile),
      5,
      planOf(thing("scarecrow", crowTile, 0)),
    );

    expect(ground.installableEquipment).toEqual([]);
    expect(ground.blockedTiles).toEqual([crowTile]);
    expect(scarecrow.installableEquipment).toEqual([]);
  });

  it("fills each Rarecrow #126 in the box of a drag with 1 hat, and refuses the ground between them", () => {
    const farCrow = rarecrowOn(0, { x: 12 });
    const check = drag(
      "cowboy_hat",
      { x1: 12, x2: 10, y1: 20, y2: 20 },
      5,
      planOf(rarecrowOn(0), farCrow),
    );

    expect(check.installableEquipment).toEqual([
      hatOn("cowboy_hat", 5),
      hatOn("cowboy_hat", 5, farCrow),
    ]);
    expect(check.blockedTiles).toEqual([{ x: 11, y: 20 }]);
  });

  it("refuses a hat on a Rarecrow that wears a hat on the day of the click (🚫)", () => {
    expect(
      drag(
        "chef_hat",
        cursorOn(crowTile),
        5,
        planOf(rarecrowOn(0), hatOn("cowboy_hat", 3)),
      ).installableEquipment,
    ).toEqual([]);
  });

  it("puts a hat on a Rarecrow before a later hat on it, which ends it early on its start day (⏳)", () => {
    const plan = planOf(rarecrowOn(0), hatOn("cowboy_hat", 7));
    const [chefHat] = drag(
      "chef_hat",
      cursorOn(crowTile),
      3,
      plan,
    ).installableEquipment;

    expect(chefHat).toEqual(hatOn("chef_hat", 3));
    expect(findEarlyEnd(plan, chefHat)?.cause).toMatchObject({
      day: 7,
      reason: "tile",
    });
  });

  it("ends the hat on the day that its Rarecrow goes, with a ⏳ line that its scarecrow goes", () => {
    const plan = planOf(rarecrowOn(0, { dateDestroyed: 10 }));
    const [hat] = drag(
      "cowboy_hat",
      cursorOn(crowTile),
      5,
      plan,
    ).installableEquipment;
    const earlyEnd = findEarlyEnd(plan, hat);

    expect(
      getShownDays(planOf(rarecrowOn(0, { dateDestroyed: 10 }), hat), hat),
    ).toEqual({ firstDay: 5, lastDay: 9 });
    expect(describeEarlyEnds([hat], earlyEnd ? [earlyEnd] : [], 5)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "📦", text: "Its scarecrow goes" },
    ]);
  });

  it("never shows a hat that is not in the hat slot, such as from a file made by hand", () => {
    const hat = thing("cowboy_hat", crowTile, 5, { slot: "held" });

    expect(getShownDays(planOf(rarecrowOn(0), hat), hat)).toEqual({
      firstDay: 5,
      lastDay: 4,
    });
  });

  it("takes the hat first with an erase, and the Rarecrow with the next erase", () => {
    const hat = hatOn("cowboy_hat", 3);
    const plan = planOf(rarecrowOn(0), hat);
    const first = planRegionErase(plan, testFarmMap, cursorOn(crowTile), 6);
    const second = planRegionErase(
      { ...plan, currentEquipment: first.equipment },
      testFarmMap,
      cursorOn(crowTile),
      6,
    );

    expect(first.erasedItems).toEqual([hat]);
    expect(second.erasedItems).toEqual([rarecrowOn(0)]);
  });
});

describe("drawing a hat on Rarecrow #126", () => {
  const front = items.cowboy_hat.skins.cowboy_hat?.icon;

  it("draws the front of the hat at full scale, 3 pixels left of and 6 pixels above the top of the Rarecrow sprite", () => {
    expect(
      getScarecrowHatPieces(hatOn("cowboy_hat", 5), rarecrowOn(0)),
    ).toEqual([{ offset: { x: 157, y: 298 }, sprite: front }]);
  });

  // SV › Object.draw: the hat sorts 4 pixels of the world under the
  // Rarecrow, which sorts as a big craftable.
  it("sorts the hat just over the Rarecrow", () => {
    const { calls, draws } = drawsOf([rarecrowOn(0), hatOn("cowboy_hat", 3)]);
    const [sx, sy, width, height] = front ?? [];

    expect(draws.map(({ depth, layer }) => [layer, depth])).toEqual([
      ["item", 21 * 16 - 6 + 10 / 40],
      ["held", 21 * 16 - 5 + 10 / 40],
    ]);
    expect(calls.at(-1)).toEqual([sx, sy, width, height, 157, 298, 20, 20]);
  });

  it("draws a Prismatic hat in the colour of the time, from a tinted copy of its front (SV › Object.draw)", () => {
    const { context: tint } = mockTintCanvas();
    const magicFront = items.magic_cowboy_hat.skins.magic_cowboy_hat?.icon;
    const { calls, images, itemsImage } = drawsOf(
      [rarecrowOn(0), hatOn("magic_cowboy_hat", 3)],
      5,
      3700,
    );

    expect(images.at(-1)).toBeInstanceOf(HTMLCanvasElement);
    expect(calls.at(-1)).toEqual([0, 0, 20, 20, 157, 298, 20, 20]);
    expect(tint.drawImage).toHaveBeenCalledWith(
      itemsImage,
      ...(magicFront ?? []),
      0,
      0,
      20,
      20,
    );
    expect(tint.putImageData.mock.calls[0]?.[0]).toEqual({
      data: Uint8ClampedArray.from([135, 234, 0, 255]),
    });
  });

  it("draws a hat that is not Prismatic from the items image, in its own colours, at any time", () => {
    const { getContext } = mockTintCanvas();
    const { images, itemsImage } = drawsOf(
      [rarecrowOn(0), hatOn("cowboy_hat", 3)],
      5,
      3700,
    );

    expect(images.at(-1)).toBe(itemsImage);
    expect(getContext).not.toHaveBeenCalled();
  });
});
