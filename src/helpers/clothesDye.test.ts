import { testFarmMap } from "../__mocks__/testFarmMap";
import { cursorOn, drag, planOf, thing } from "../__mocks__/testHolders";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { readFarmData, toSavedFarmData } from "../state/farmData";
import {
  chooseDye,
  getHandDye,
  getUndyedSliders,
  isDyeable,
  readDye,
} from "./clothesDye";
import { getDyeRgb } from "./dyePots";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { pickEquipment } from "./handTurn";
import {
  dressClothes,
  getKeyColours,
  multiplyColour,
  toOutfit,
} from "./mannequinClothes";
import { renderHeldToContext } from "./renderHeld";
import { renderWornDraw } from "./renderMannequin";

const tile = { x: 10, y: 20 };
const dye: IDyeColor = { blue: 200, green: 160, red: 40 };
const dyeRgb = [40, 160, 200];

const mannequinOn = (date: number) => thing("mannequin_m", tile, date);
const wornOn = (
  equipmentId: string,
  slot: THeldSlot,
  more: Partial<IInstalledEquipment> = {},
) => thing(equipmentId, tile, 3, { slot, ...more });

const inHand = (equipmentId: string, more: Partial<ISelectedItem> = {}) => ({
  id: equipmentId,
  type: "equipment" as const,
  ...more,
});

// The mock canvas is white, so each copy is the colour that tints it.
const tintedColours = (putImageData: { mock: { calls: unknown[][] } }) =>
  putImageData.mock.calls.map(([data]) =>
    Array.from((data as { data: Uint8ClampedArray }).data),
  );

const fileWith = (...cells: unknown[]) => ({
  buildings: [],
  crops: {},
  date: 0,
  equipment: { 3: { 7: cells } },
  farm: "beach",
  houseUpgrades: [],
  petBowlPaints: [],
  version: 8,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the clothes that a dye takes", () => {
  it.each([
    ["a shirt that the game dyes", "backpack_shirt", "backpack_shirt", true],
    ["pants that the game dyes", "baggy_pants", "baggy_pants", true],
    ["a shirt that the game does not dye", "shirt", "shirt_1001", false],
    ["a prismatic shirt", "prismatic_shirt", "prismatic_shirt_1223", false],
    ["prismatic pants", "prismatic_pants", "prismatic_pants", false],
    ["boots", "work_boots", "work_boots", false],
    ["a hat", "cowboy_hat", "cowboy_hat", false],
  ])("is %s: %s", (_, equipmentId, skin, dyeable) => {
    expect(isDyeable({ equipmentId, skin })).toBe(dyeable);
  });

  it("is 55 shirts and 11 pants, and no prismatic piece", () => {
    const dyeable = Object.values(items).flatMap((item) =>
      item.skinOrder.flatMap((skin) =>
        item.skins[skin]?.dyeable === true ? [item.kind] : [],
      ),
    );

    expect(dyeable.filter((kind) => kind === "shirt")).toHaveLength(55);
    expect(dyeable.filter((kind) => kind === "pants")).toHaveLength(11);
  });
});

describe("the dye in hand", () => {
  const sliders = { hue: 25, saturation: 80, value: 60 };

  it("is no dye with no sliders or with No dye, and the colour of the sliders with a dye", () => {
    expect(getHandDye(undefined)).toBeUndefined();
    expect(getHandDye({ isDyed: false, sliders })).toBeUndefined();
    expect(getHandDye({ isDyed: true, sliders })).toEqual({
      blue: 30,
      green: 153,
      red: 91,
    });
    expect(getDyeRgb(sliders)).toEqual([91, 153, 30]);
  });

  it('keeps the sliders with "No dye", and dyes with the sliders that the user moves', () => {
    const moved = { ...sliders, hue: 70 };
    const noDye = chooseDye({ isDyed: true, sliders }, undefined);

    expect(chooseDye(undefined, undefined)).toBeUndefined();
    expect(noDye).toEqual({ isDyed: false, sliders });
    expect(chooseDye(noDye, sliders)).toEqual({ isDyed: true, sliders });
    expect(chooseDye(noDye, moved)).toEqual({ isDyed: true, sliders: moved });
  });

  it("starts the sliders at the colour of the piece with no dye, as the dye pots do", () => {
    const undyed = getUndyedSliders({
      equipmentId: "backpack_shirt",
      skin: "backpack_shirt",
    });

    expect(undyed).toEqual({ hue: 0, saturation: 100, value: 100 });
    expect(getHandDye({ isDyed: true, sliders: undyed })).toEqual({
      blue: 0,
      green: 0,
      red: 255,
    });
  });

  it("goes in the hand with the piece", () => {
    expect(
      pickEquipment(
        undefined,
        "backpack_shirt",
        "backpack_shirt",
        undefined,
        dye,
      ),
    ).toEqual({
      dye,
      id: "backpack_shirt",
      skin: "backpack_shirt",
      type: "equipment",
    });
    expect(
      pickEquipment(undefined, "backpack_shirt", "backpack_shirt"),
    ).not.toHaveProperty("dye");
  });
});

describe("a dyed piece put down", () => {
  it("keeps the dye of the hand in the shirt on the mannequin", () => {
    const check = checkEquipmentDrag(
      equipmentForRegion(inHand("backpack_shirt", { dye }), cursorOn(tile), 3),
      planOf(mannequinOn(0)),
      testFarmMap,
    );

    expect(check.installableEquipment).toEqual([
      wornOn("backpack_shirt", "shirt", { dye }),
    ]);
  });

  it("puts no dye in a piece that the game does not dye", () => {
    ["shirt", "prismatic_pants", "work_boots"].forEach((equipmentId) => {
      const [placed] = equipmentForRegion(
        inHand(equipmentId, { dye }),
        cursorOn(tile),
        3,
      );

      expect(placed).not.toHaveProperty("dye");
    });
  });

  it("puts no dye in a piece with no dye in hand", () => {
    const [placed] = drag(
      "baggy_pants",
      cursorOn(tile),
      3,
      planOf(mannequinOn(0)),
    ).installableEquipment;

    expect(placed).not.toHaveProperty("dye");
  });
});

describe("drawing a dyed piece", () => {
  const shirtSkin = items.backpack_shirt.skins.backpack_shirt;

  it("gives the shirt, the dye sleeves and the pants the dye, and a piece with no dye its own colour", () => {
    const shirt = wornOn("backpack_shirt", "shirt", { dye });
    const pants = wornOn("baggy_pants", "pants", { dye });
    const dressed = dressClothes(toOutfit([shirt, pants]));
    const keyColours = items.mannequin_m.skins.mannequin_m?.keyColours ?? [];
    const sleeves = shirtSkin?.shirt?.sleeves ?? [];

    expect(dressed.shirt?.colour).toEqual(dyeRgb);
    expect(dressed.pants?.colour).toEqual(dyeRgb);
    expect(getKeyColours(keyColours, dressed).slice(0, 3)).toEqual(
      sleeves.map(({ colour }) => multiplyColour(colour, [40, 160, 200])),
    );
    expect(
      dressClothes(toOutfit([wornOn("backpack_shirt", "shirt")])).shirt?.colour,
    ).toEqual(shirtSkin?.colour?.slice(0, 3));
  });

  it("tints the mask of the shirt and the pants on a mannequin with the dye", () => {
    const { context: tint } = mockTintCanvas();
    const context = {
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const outfit = toOutfit([
      wornOn("backpack_shirt", "shirt", { dye }),
      wornOn("baggy_pants", "pants", { dye: { blue: 9, green: 8, red: 7 } }),
    ]);

    renderWornDraw(
      context,
      document.createElement("canvas"),
      mannequinOn(0),
      { outfit, type: "outfit" },
      undefined,
    );

    expect(tintedColours(tint.putImageData)).toEqual(
      expect.arrayContaining([
        [...dyeRgb, 255],
        [7, 8, 9, 255],
      ]),
    );
  });

  it("tints the icon of a dyed shirt on a sign again: its plain front, then its mask front in the dye", () => {
    const { context: tint } = mockTintCanvas();
    const itemsImage = document.createElement("canvas");
    const context = { globalAlpha: 1 } as CanvasRenderingContext2D;
    const draws: unknown[][] = [];

    context.drawImage = vi.fn((...args: unknown[]) => {
      draws.push([args[0] === itemsImage, ...args.slice(1, 5)]);
    });
    renderHeldToContext(
      context,
      itemsImage,
      wornOn("backpack_shirt", "held", { dye }),
      thing("sign", tile, 0),
      { date: 5 },
    );

    const [plainX, plainY] = shirtSkin?.shirt?.plain ?? [];

    expect(draws.slice(-2)).toEqual([
      [true, plainX, plainY, 8, 8],
      [false, 0, 0, 8, 8],
    ]);
    expect(tintedColours(tint.putImageData).at(-1)).toEqual([...dyeRgb, 255]);
  });
});

describe("a dye in the plan file", () => {
  const mannequinAt = {
    dateInstalled: 0,
    equipmentId: "mannequin_m",
    skin: "mannequin_m",
    type: "equipment",
    x: 7,
    y: 3,
  };
  const shirtAt = (more: Record<string, unknown> = {}) => ({
    ...mannequinAt,
    dateInstalled: 2,
    equipmentId: "backpack_shirt",
    skin: "backpack_shirt",
    slot: "shirt",
    ...more,
  });

  it("keeps the dye of a dyed shirt, saves it, and reads it back", () => {
    const cells = [mannequinAt, shirtAt({ dye })];
    const read = readFarmData(fileWith(...cells));

    if (read === undefined) {
      throw new Error("The farm file is not valid");
    }

    const saved: unknown = JSON.parse(toSavedFarmData(read.data));

    expect(read.badItems).toEqual([]);
    expect(saved).toEqual(fileWith(...cells));
    expect(readFarmData(saved)?.data.equipment).toEqual({ 3: { 7: cells } });
  });

  it.each([
    ["a channel over 255", { ...dye, red: 256 }],
    ["a channel under 0", { ...dye, green: -1 }],
    ["a channel that is not whole", { ...dye, blue: 1.5 }],
    ["a channel that is not there", { green: 1, red: 1 }],
    ["a colour that is not a record", [40, 160, 200]],
    ["a hex colour", "#28a0c8"],
  ])("drops a dye with %s, and keeps the shirt", (_, badDye) => {
    const read = readFarmData(fileWith(mannequinAt, shirtAt({ dye: badDye })));

    expect(read?.badItems).toEqual([]);
    expect(read?.data.equipment[3][7]).toEqual([mannequinAt, shirtAt()]);
  });

  it("drops a dye from a piece that the game does not dye, and keeps the piece", () => {
    const cells = [
      mannequinAt,
      shirtAt({ dye, equipmentId: "shirt", skin: "shirt_1001" }),
      {
        ...shirtAt({ dye }),
        equipmentId: "work_boots",
        skin: "work_boots",
        slot: "boots",
      },
    ];

    expect(readFarmData(fileWith(...cells))?.data.equipment[3][7]).toEqual([
      mannequinAt,
      shirtAt({ equipmentId: "shirt", skin: "shirt_1001" }),
      {
        ...shirtAt(),
        equipmentId: "work_boots",
        skin: "work_boots",
        slot: "boots",
      },
    ]);
  });

  it("keeps only the 3 channels of a dye", () => {
    expect(
      readDye(
        { equipmentId: "baggy_pants", skin: "baggy_pants" },
        { ...dye, alpha: 255 },
      ),
    ).toEqual(dye);
  });
});
