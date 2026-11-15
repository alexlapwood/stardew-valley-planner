import { sameItemImages } from "../__helpers__/itemImages";
import {
  makeTestFarmMapFile,
  testFarmMap,
  testRuleFlags,
} from "../__mocks__/testFarmMap";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { describeEarlyEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { decodeFarmMap } from "./farmMap";
import { canHold, getHolderKind, getSlotFor, isHeldOnlyItem } from "./holders";
import type { ICurrentItems } from "./itemPlacement";
import { getMannequinArmsPieces, getMannequinHatPieces } from "./mannequinHat";
import { canInstallAt } from "./placementRules";
import { letsPlayerPass } from "./planThings";
import { planRegionErase } from "./regionErase";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";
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

// A mannequin is a 1 by 1 big craftable with looks of 16 by 32. The canvas has
// 16 pixels for each tile, so the top-left pixel of the tile at 10, 20 is
// 160, 320, and the top of the look is 1 tile higher, at 304.
const tile = { x: 10, y: 20 };
const mannequinOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("mannequin_m", tile, date, more);
const hatOn = (equipmentId: string, date: number, at = tile) =>
  thing(equipmentId, at, date, { slot: "hat" });

const mannequinIds = [
  "cursed_mannequin_f",
  "cursed_mannequin_m",
  "mannequin_f",
  "mannequin_m",
];

const skinOf = (equipmentId: string) =>
  items[equipmentId].skins[items[equipmentId].skinOrder[0]];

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
  selectedItem: Omit<ISelectedItem, "type">,
  region: ReturnType<typeof cursorOn>,
  date: number,
  plan: ICurrentItems,
) {
  return checkEquipmentDrag(
    equipmentForRegion({ ...selectedItem, type: "equipment" }, region, date),
    plan,
    testFarmMap,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe("the mannequins of the game data", () => {
  it("has the 4 mannequins as big craftables that hold a hat, each with 4 looks of 1 tile and 16 by 32 pixels", () => {
    expect(
      mannequinIds.map((equipmentId) => {
        const skin = skinOf(equipmentId);

        return {
          holder: getHolderKind({
            equipmentId,
            skin: items[equipmentId].skinOrder[0],
          }),
          kind: items[equipmentId].kind,
          looks: skin?.turns?.map(({ size, sprite }) => [
            size,
            sprite.slice(2),
          ]),
        };
      }),
    ).toEqual(
      mannequinIds.map(() => ({
        holder: "mannequin",
        kind: "bigCraftable",
        looks: Array.from({ length: 4 }, () => [
          { height: 1, width: 1 },
          [16, 32],
        ]),
      })),
    );
    expect(mannequinIds.filter(isHeldOnlyItem)).toEqual([]);
  });

  it("has the front as its first look, with the shoes of the stand-in farmer, and the front of the game menu as its icon", () => {
    mannequinIds.forEach((equipmentId) => {
      const skin = skinOf(equipmentId);

      expect(skin?.turns?.[0]?.sprite).toEqual(skin?.sprite);
      expect(skin?.icon).not.toEqual(skin?.sprite);
    });
  });

  it("wears the hat look of each facing, in the turn order of the game: front, left, back, right", () => {
    mannequinIds.forEach((equipmentId) => {
      expect(skinOf(equipmentId)?.turns?.map(({ hat }) => hat)).toEqual([
        { look: 0, offset: [-2, -6] },
        { look: 2, offset: [-2, -6] },
        { look: 3, offset: [-2, -7] },
        { look: 1, offset: [-2, -6] },
      ]);
    });
  });

  it("has the arms that go over the hat in the front, left and right looks, each of the size of its look, and none in the back look (SV › FarmerRenderer.draw)", () => {
    mannequinIds.forEach((equipmentId) => {
      expect(
        skinOf(equipmentId)?.turns?.map(({ arms, sprite }) =>
          arms === undefined
            ? "under the hat"
            : [arms.slice(2), sprite.slice(2)],
        ),
      ).toEqual([
        [
          [16, 32],
          [16, 32],
        ],
        [
          [16, 32],
          [16, 32],
        ],
        "under the hat",
        [
          [16, 32],
          [16, 32],
        ],
      ]);
    });
  });

  it.each([
    ["a hat", "cowboy_hat", true],
    ["a held-only object", "wine", false],
    ["a big craftable", "keg", false],
    ["a 1 by 1 piece of furniture", "oak_chair", false],
  ])("tells if a mannequin takes %s", (_, equipmentId, expected) => {
    expect(canHold(mannequinOn(0), thing(equipmentId, tile, 0))).toBe(expected);
  });

  it.each<[string, IInstalledEquipment, THeldSlot | undefined]>([
    ["a sign, as its held item", thing("sign", tile, 0), "held"],
    [
      "no table, as a big craftable",
      thing("oak_end_table", tile, 0),
      undefined,
    ],
    ["no Item Pedestal", thing("item_pedestal", tile, 0), undefined],
    [
      "no Rarecrow #126",
      thing("scarecrow", tile, 0, { skin: "rarecrow_126" }),
      undefined,
    ],
    ["no other mannequin", mannequinOn(0), undefined],
  ])("puts a mannequin in %s", (_, holder, slot) => {
    expect(getSlotFor(holder, mannequinOn(0))).toBe(slot);
  });
});

describe("a mannequin on the ground", () => {
  // 0: no flags, z: tillable + buildable + floorable,
  // N: tillable + blocked + floorable (a NoFurniture tile), g: blocked,
  // w: floorable, 1: tillable, F: tillable + noSprinklers + floorable
  const row = "0zNgw1F";
  const file = makeTestFarmMapFile(row.length, 1);

  file.farm.rules = { flags: testRuleFlags, planes: [[row]] };

  const map = decodeFarmMap("row", file);
  const allowedOf = (equipmentId: string, skin: string) =>
    Array.from(row, (_, x) => canInstallAt(map, { equipmentId, skin }, x, 0));

  it("goes on the tiles of the farm that take a big craftable, as a scarecrow does, and not on a blocked tile", () => {
    expect(allowedOf("mannequin_m", "mannequin_m")).toEqual(
      allowedOf("scarecrow", "scarecrow"),
    );
    expect(allowedOf("mannequin_m", "mannequin_m")).toEqual([
      true,
      true,
      false,
      false,
      true,
      true,
      true,
    ]);
  });

  it("goes down on 1 tile in the turn in hand, and the player cannot walk through it", () => {
    const check = drag(
      { id: "mannequin_m", turn: 2 },
      cursorOn(tile),
      5,
      planOf(),
    );

    expect(check.installableEquipment).toEqual([mannequinOn(5, { turn: 2 })]);
    expect(check.freeTiles).toEqual([tile]);
    expect(letsPlayerPass(mannequinOn(5))).toBe(false);
  });

  it("refuses a tile with another thing on it (🚫), and a table, which does not take a big craftable", () => {
    const keg = drag(
      { id: "mannequin_m" },
      cursorOn(tile),
      5,
      planOf(thing("keg", tile, 0)),
    );
    const table = drag(
      { id: "mannequin_m" },
      cursorOn(tile),
      5,
      planOf(thing("oak_end_table", tile, 0)),
    );

    expect(keg.installableEquipment).toEqual([]);
    expect(table.installableEquipment).toEqual([]);
  });

  it("goes on a sign as the item that the sign shows", () => {
    const check = drag(
      { id: "mannequin_m", turn: 1 },
      cursorOn(tile),
      5,
      planOf(thing("sign", tile, 0)),
    );

    expect(check.installableEquipment).toEqual([
      mannequinOn(5, { slot: "held", turn: 1 }),
    ]);
  });
});

describe("a hat put on a mannequin", () => {
  it("goes in the hat slot of the mannequin under the cursor, on the tile of the mannequin", () => {
    const check = drag(
      { id: "cowboy_hat" },
      cursorOn(tile),
      5,
      planOf(mannequinOn(0, { turn: 3 })),
    );

    expect(check.installableEquipment).toEqual([hatOn("cowboy_hat", 5)]);
    expect(check.freeTiles).toEqual([tile]);
  });

  it("fills each mannequin in the box of a drag with 1 hat, and refuses the ground between them", () => {
    const farTile = { x: 12, y: 20 };
    const check = drag(
      { id: "cowboy_hat" },
      { x1: 12, x2: 10, y1: 20, y2: 20 },
      5,
      planOf(mannequinOn(0), thing("mannequin_f", farTile, 0)),
    );

    expect(check.installableEquipment).toEqual([
      hatOn("cowboy_hat", 5),
      hatOn("cowboy_hat", 5, farTile),
    ]);
    expect(check.blockedTiles).toEqual([{ x: 11, y: 20 }]);
  });

  it("refuses a hat on a mannequin that wears a hat on the day of the click (🚫)", () => {
    expect(
      drag(
        { id: "chef_hat" },
        cursorOn(tile),
        5,
        planOf(mannequinOn(0), hatOn("cowboy_hat", 3)),
      ).installableEquipment,
    ).toEqual([]);
  });

  it("puts a hat on a mannequin before a later hat on it, which ends it early on its start day (⏳)", () => {
    const plan = planOf(mannequinOn(0), hatOn("cowboy_hat", 7));
    const [chefHat] = drag(
      { id: "chef_hat" },
      cursorOn(tile),
      3,
      plan,
    ).installableEquipment;

    expect(chefHat).toEqual(hatOn("chef_hat", 3));
    expect(findEarlyEnd(plan, chefHat)?.cause).toMatchObject({
      day: 7,
      reason: "tile",
    });
  });

  it("ends the hat on the day that its mannequin goes, with a ⏳ line that its mannequin goes", () => {
    const plan = planOf(mannequinOn(0, { dateDestroyed: 10 }));
    const [hat] = drag(
      { id: "cowboy_hat" },
      cursorOn(tile),
      5,
      plan,
    ).installableEquipment;
    const earlyEnd = findEarlyEnd(plan, hat);

    expect(
      getShownDays(planOf(mannequinOn(0, { dateDestroyed: 10 }), hat), hat),
    ).toEqual({ firstDay: 5, lastDay: 9 });
    expect(describeEarlyEnds([hat], earlyEnd ? [earlyEnd] : [], 5)).toEqual([
      { icon: "📦", text: "Ends on Sp 11" },
      { icon: "📦", text: "Its mannequin goes" },
    ]);
  });

  it("takes the hat first with an erase, and the mannequin with the next erase", () => {
    const hat = hatOn("cowboy_hat", 3);
    const plan = planOf(mannequinOn(0), hat);
    const first = planRegionErase(plan, testFarmMap, cursorOn(tile), 6);
    const second = planRegionErase(
      { ...plan, currentEquipment: first.equipment },
      testFarmMap,
      cursorOn(tile),
      6,
    );

    expect(first.erasedItems).toEqual([hat]);
    expect(second.erasedItems).toEqual([mannequinOn(0)]);
  });
});

describe("drawing a hat on a mannequin", () => {
  const [hatX, hatY] = skinOf("cowboy_hat")?.icon ?? [];

  it.each([
    [0, "front", 0, { x: 158, y: 298 }],
    [1, "left", 2, { x: 158, y: 298 }],
    [2, "back", 3, { x: 158, y: 297 }],
    [3, "right", 1, { x: 158, y: 298 }],
  ])(
    "draws turn %s with the %s look of the hat at full scale, from the top-left of the look of the mannequin",
    (turn, _, look, offset) => {
      expect(
        getMannequinHatPieces(
          hatOn("cowboy_hat", 5),
          mannequinOn(0, turn === 0 ? {} : { turn }),
        ),
      ).toEqual([{ offset, sprite: [hatX, (hatY ?? 0) + look * 20, 20, 20] }]);
    },
  );

  it("draws the front look on a mannequin with a turn that it does not have, as the plan reads it", () => {
    expect(
      getMannequinHatPieces(
        hatOn("cowboy_hat", 5),
        mannequinOn(0, { turn: 4 }),
      ),
    ).toEqual([{ offset: { x: 158, y: 298 }, sprite: [hatX, hatY, 20, 20] }]);
  });

  // SV › Mannequin.draw: the farmer of the mannequin sorts 1 pixel of the
  // world over the mannequin, which sorts as a big craftable.
  it("sorts the hat just over the turned mannequin", () => {
    const { calls, draws } = drawsOf([
      mannequinOn(0, { turn: 2 }),
      hatOn("cowboy_hat", 3),
    ]);
    const [sx, sy, width, height] =
      skinOf("mannequin_m")?.turns?.[2]?.sprite ?? [];

    expect(draws.map(({ depth, layer }) => [layer, depth])).toEqual([
      ["item", 21 * 16 - 6 + 10 / 40],
      ["held", 21 * 16 - 6 + 10 / 40 + 0.25],
    ]);
    expect(calls).toEqual([
      [sx, sy, width, height, 160, 304, width, height],
      [hatX, (hatY ?? 0) + 60, 20, 20, 158, 297, 20, 20],
    ]);
  });

  it("draws a Prismatic hat in the colour of the time, from a tinted copy of the look of the turn (SV › FarmerRenderer.drawHairAndAccesories)", () => {
    const { context: tint } = mockTintCanvas();
    const [magicX, magicY] = skinOf("magic_turban")?.icon ?? [];
    const { calls, images, itemsImage } = drawsOf(
      [mannequinOn(0, { turn: 2 }), hatOn("magic_turban", 3)],
      5,
      6100,
    );

    expect(images.at(-1)).toBeInstanceOf(HTMLCanvasElement);
    expect(calls.at(-1)).toEqual([0, 0, 20, 20, 158, 297, 20, 20]);
    expect(tint.drawImage).toHaveBeenCalledWith(
      itemsImage,
      magicX,
      (magicY ?? 0) + 60,
      20,
      20,
      0,
      0,
      20,
      20,
    );
    expect(tint.putImageData.mock.calls[0]?.[0]).toEqual({
      data: Uint8ClampedArray.from([15, 246, 253, 255]),
    });
  });

  it.each([
    [0, "front"],
    [1, "left"],
    [3, "right"],
  ])(
    "draws turn %s (%s) as the game does: the mannequin, then the hat, then the arms over the hat in the place of the mannequin",
    (turn, _) => {
      const look = skinOf("mannequin_m")?.turns?.[turn];
      const [sx, sy, width, height] = look?.sprite ?? [];
      const [ax, ay] = look?.arms ?? [];
      const [maskX, maskY] = skinOf("totem_mask")?.icon ?? [];
      const row = look?.hat?.look ?? 0;
      const { calls } = drawsOf([
        mannequinOn(0, turn === 0 ? {} : { turn }),
        hatOn("totem_mask", 3),
      ]);

      expect(calls).toEqual([
        [sx, sy, width, height, 160, 304, width, height],
        [maskX, (maskY ?? 0) + row * 20, 20, 20, 158, 298, 20, 20],
        [ax, ay, 16, 32, 160, 304, 16, 32],
      ]);
    },
  );

  it("draws turn 2 (back) as the game does: the arms stay in the mannequin, under the hat", () => {
    const [sx, sy, width, height] =
      skinOf("mannequin_m")?.turns?.[2]?.sprite ?? [];
    const [maskX, maskY] = skinOf("totem_mask")?.icon ?? [];

    expect(
      drawsOf([mannequinOn(0, { turn: 2 }), hatOn("totem_mask", 3)]).calls,
    ).toEqual([
      [sx, sy, width, height, 160, 304, width, height],
      [maskX, (maskY ?? 0) + 60, 20, 20, 158, 297, 20, 20],
    ]);
    expect(getMannequinArmsPieces(mannequinOn(0, { turn: 2 }))).toEqual([]);
  });

  it.each([0, 1, 2, 3])(
    "draws turn %s with no hat as before: only the look of the turn, with the arms in it, and no arms over it",
    (turn) => {
      const [sx, sy, width, height] =
        skinOf("mannequin_m")?.turns?.[turn]?.sprite ?? [];

      expect(
        drawsOf([mannequinOn(0, turn === 0 ? {} : { turn })]).calls,
      ).toEqual([[sx, sy, width, height, 160, 304, width, height]]);
    },
  );

  it("puts the arms of a turn in the place of the look of the turn, and those of the front on a turn that the mannequin does not have", () => {
    const turns = skinOf("mannequin_f")?.turns;

    expect(
      getMannequinArmsPieces(thing("mannequin_f", tile, 0, { turn: 3 })),
    ).toEqual([{ offset: { x: 160, y: 304 }, sprite: turns?.[3]?.arms }]);
    expect(
      getMannequinArmsPieces(thing("mannequin_f", tile, 0, { turn: 4 })),
    ).toEqual([{ offset: { x: 160, y: 304 }, sprite: turns?.[0]?.arms }]);
  });

  it("draws the arms over a Prismatic hat in their own colours, from the items image", () => {
    const { context: tint } = mockTintCanvas();
    const [ax, ay] = skinOf("mannequin_m")?.turns?.[0]?.arms ?? [];
    const { calls, images, itemsImage } = drawsOf(
      [mannequinOn(0), hatOn("magic_turban", 3)],
      5,
      6100,
    );

    expect(images.at(-2)).toBeInstanceOf(HTMLCanvasElement);
    expect(images.at(-1)).toBe(itemsImage);
    expect(calls.at(-1)).toEqual([ax, ay, 16, 32, 160, 304, 16, 32]);
    expect(tint.putImageData).toHaveBeenCalledTimes(1);
  });

  it("draws a hat that is not Prismatic from the items image, in its own colours, at any time", () => {
    const { getContext } = mockTintCanvas();
    const { images, itemsImage } = drawsOf(
      [mannequinOn(0), hatOn("cowboy_hat", 3)],
      5,
      6100,
    );

    expect(images.at(-1)).toBe(itemsImage);
    expect(getContext).not.toHaveBeenCalled();
  });
});
