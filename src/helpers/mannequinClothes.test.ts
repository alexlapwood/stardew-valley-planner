import { sameItemImages } from "../__helpers__/itemImages";
import {
  byTile,
  cursorOn,
  drag,
  eraseOn,
  planOf,
  thing,
} from "../__mocks__/testHolders";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { canHold, getSlotFor } from "./holders";
import {
  dressClothes,
  getKeyColours,
  multiplyColour,
  toOutfit,
} from "./mannequinClothes";
import { getItemDraws } from "./renderItems";
import { sortDraws } from "./renderSorted";

// A mannequin look is 16 by 32, so its top is 1 tile over its tile.
const tile = { x: 10, y: 20 };
const top = { x: 160, y: 304 };
const mannequinOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("mannequin_m", tile, date, more);
const wornOn = (
  equipmentId: string,
  slot: THeldSlot,
  date: number,
  more: Partial<IInstalledEquipment> = {},
) => thing(equipmentId, tile, date, { slot, ...more });

const hat = wornOn("cowboy_hat", "hat", 3);
const shirt = wornOn("shirt", "shirt", 3, { skin: "shirt_1182" });
const pants = wornOn("baggy_pants", "pants", 3);
const boots = wornOn("work_boots", "boots", 3);

const skinOf = (equipmentId: string, skin = items[equipmentId].skinOrder[0]) =>
  items[equipmentId].skins[skin];
const mannequinSkin = skinOf("mannequin_m");
const turnOf = (turn: number) => mannequinSkin?.turns?.[turn];
const noRect: TSpriteRect = [0, 0, 0, 0];

const ofKind = (kind: IItem["kind"]) =>
  Object.keys(items).filter((itemId) => items[itemId].kind === kind);

const pantsFrames = (equipmentId: string) =>
  skinOf(equipmentId)?.turns?.map(({ clothes }) => clothes?.pants.frame);

afterEach(() => {
  vi.restoreAllMocks();
});

interface IDrawScene {
  hand?: IFarmItems<TFarmItem[]>;
  holders?: IFarmItems<TFarmItem[]>;
  time?: number;
}

function drawsOf(
  equipment: IInstalledEquipment[],
  { hand, holders, time }: IDrawScene = {},
) {
  let flipped = false;
  const calls: unknown[][] = [];
  const context = {
    drawImage: vi.fn((...args: unknown[]) => {
      calls.push([...args, ...(flipped ? ["flipped"] : [])]);
    }),
    restore: () => {
      flipped = false;
    },
    save: vi.fn(),
    scale: () => {
      flipped = true;
    },
    translate: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
  const image = {} as CanvasImageSource;
  const draws = getItemDraws(
    context,
    sameItemImages(image),
    byTile(equipment),
    5,
    () => ({ matureDate: undefined, stageDates: [] }),
    undefined,
    { time },
    holders,
    hand,
  );

  sortDraws(draws).forEach(({ draw }) => {
    draw();
  });

  return {
    calls,
    draws,
    fromItems: calls.map(([source]) => source === image),
    image,
  };
}

const atTop = (rect: TSpriteRect | undefined, dx = 0, dy = 0) => {
  const [x, y, width, height] = rect ?? noRect;

  return [x, y, width, height, top.x + dx, top.y + dy, width, height];
};

const fromCopy = (rect: TSpriteRect | undefined, dx = 0, dy = 0) => {
  const [, , width, height] = rect ?? noRect;

  return [0, 0, width, height, top.x + dx, top.y + dy, width, height];
};

describe("the clothes of the game data", () => {
  it("has 195 shirts, 18 pants and 18 boots, all held-only, with the colour of no dye on each shirt and pants", () => {
    const skins = ["shirt", "pants", "boots"].flatMap((kind) =>
      ofKind(kind as IItem["kind"]).flatMap((itemId) =>
        items[itemId].skinOrder.map((skin) => items[itemId].skins[skin]),
      ),
    );

    expect(
      ["shirt", "pants", "boots"].map(
        (kind) => ofKind(kind as IItem["kind"]).length,
      ),
    ).toEqual([195, 18, 18]);
    expect(skins).toHaveLength(303 + 18 + 18);
    expect(skins.every((skin) => skin?.heldOnly === true)).toBe(true);
    expect(
      skins.every(
        (skin) => (skin?.boots === undefined) === (skin?.colour !== undefined),
      ),
    ).toBe(true);
  });

  it("gives each mannequin the key colours of its sleeves and shoes, and the clothes places of each turn: female pants frames for a female mannequin", () => {
    expect(mannequinSkin?.keyColours).toHaveLength(7);
    expect(pantsFrames("mannequin_m")).toEqual([3, 4, 5, 4]);
    expect(pantsFrames("mannequin_f")).toEqual([0, 1, 2, 1]);
    expect(
      mannequinSkin?.turns?.map(({ clothes }) => clothes?.shirt.look),
    ).toEqual([0, 2, 3, 1]);
  });
});

describe("clothes put on a mannequin", () => {
  it.each([
    ["a hat", hat, "hat"],
    ["a shirt", shirt, "shirt"],
    ["pants", pants, "pants"],
    ["boots", boots, "boots"],
  ])("puts %s in the slot of its kind", (_, worn, slot) => {
    expect(getSlotFor(mannequinOn(0), worn)).toBe(slot);
  });

  it.each([
    ["a sign, in its held slot", thing("sign", tile, 0), "held"],
    ["no table", thing("oak_table", tile, 0), undefined],
    ["no Item Pedestal", thing("item_pedestal", tile, 0), undefined],
    [
      "no Rarecrow #126",
      thing("scarecrow", tile, 0, { skin: "rarecrow_126" }),
      undefined,
    ],
  ])("puts a shirt, pants and boots in %s", (_, holder, slot) => {
    [shirt, pants, boots].forEach((worn) => {
      expect(getSlotFor(holder, worn)).toBe(slot);
      expect(canHold(holder, { ...worn, slot: undefined })).toBe(
        slot !== undefined,
      );
    });
  });

  it("puts a shirt in hand on the mannequin under the cursor, in its shirt slot", () => {
    const check = drag("shirt", cursorOn(tile), 3, planOf(mannequinOn(0)));

    expect(check.installableEquipment).toEqual([wornOn("shirt", "shirt", 3)]);
    expect(check.freeTiles).toEqual([tile]);
  });

  it("takes a hat, a shirt, pants and boots on 1 mannequin, each of its own", () => {
    let things = [mannequinOn(0)];

    ["work_boots", "baggy_pants", "shirt", "cowboy_hat"].forEach((itemId) => {
      const check = drag(itemId, cursorOn(tile), 3, planOf(...things));

      expect(check.installableEquipment).toHaveLength(1);
      things = [...things, ...check.installableEquipment];
    });

    expect(things.map(({ slot }) => slot)).toEqual([
      undefined,
      "boots",
      "pants",
      "shirt",
      "hat",
    ]);
  });

  it.each([
    ["a 2nd shirt", "sailor_shirt", shirt],
    ["2nd pants", "skirt", pants],
    ["2nd boots", "combat_boots", boots],
  ])(
    "refuses %s on a mannequin that wears one on the day of the click (🚫), as a 2nd hat",
    (_, itemId, worn) => {
      const plan = planOf(mannequinOn(0), hat, worn);

      expect(
        drag(itemId, cursorOn(tile), 5, plan).installableEquipment,
      ).toEqual([]);
    },
  );

  it("takes off the hat, the shirt, the pants and the boots in the order of the game, and then the mannequin, whatever the order of the plan", () => {
    let plan = planOf(mannequinOn(0), boots, pants, shirt, hat);
    const taken: (readonly TFarmItem[])[] = [];

    Array.from({ length: 5 }).forEach(() => {
      const erase = eraseOn(plan, tile, 6);

      taken.push(erase.taken);
      plan = { ...plan, currentEquipment: erase.plan.currentEquipment };
    });

    expect(taken).toEqual([[hat], [shirt], [pants], [boots], [mannequinOn(0)]]);
  });
});

describe("the colours of the clothes on a mannequin", () => {
  it("multiplies colours in the bytes of the game (SV › Utility.MultiplyColor)", () => {
    expect(multiplyColour([255, 128, 0, 255], [40, 160, 200])).toEqual([
      40, 80, 0, 255,
    ]);
    expect(multiplyColour([200, 200, 200, 170], [255, 255, 255])).toEqual([
      200, 200, 200, 170,
    ]);
  });

  it("keeps the sleeves and the shoes of the mannequin with no shirt and no boots", () => {
    expect(getKeyColours(mannequinSkin?.keyColours ?? [], {})).toEqual(
      mannequinSkin?.keyColours,
    );
  });

  it("gives the sleeves the colours of the shirt, with the dye sleeves times the colour of the shirt, and the shoes the colours of the boots", () => {
    const sleeves: IShirtSleeve[] = [
      { colour: [255, 255, 255, 255], dye: true },
      { colour: [10, 20, 30, 255] },
      { colour: [128, 128, 128, 170] },
    ];
    const shoes = skinOf("work_boots")?.boots?.shoes ?? [];
    const colours = getKeyColours(mannequinSkin?.keyColours ?? [], {
      boots: { shoes },
      shirt: {
        colour: [40, 160, 200],
        shirt: { mask: noRect, plain: noRect, sleeves },
      },
    });

    expect(colours).toEqual([
      [40, 160, 200, 255],
      [10, 20, 30, 255],
      [128, 128, 128, 170],
      ...shoes,
    ]);
  });

  it("leaves the sleeves of the mannequin to a shirt with no sleeves", () => {
    const colours = getKeyColours(
      mannequinSkin?.keyColours ?? [],
      dressClothes(toOutfit([wornOn("bikini_top", "shirt", 3)])),
    );

    expect(skinOf("bikini_top")?.shirt?.sleeves).toBeUndefined();
    expect(colours).toEqual(mannequinSkin?.keyColours);
  });

  it("draws a piece of clothes in its own colour, and a prismatic one in the colour of the time", () => {
    const prismatic = wornOn("prismatic_pants", "pants", 3);

    expect(dressClothes(toOutfit([pants])).pants?.colour).toEqual(
      skinOf("baggy_pants")?.colour?.slice(0, 3),
    );
    expect(dressClothes(toOutfit([prismatic]), 0).pants?.colour).toEqual([
      255, 0, 0,
    ]);
    expect(dressClothes(toOutfit([prismatic]), 4500).pants?.colour).toEqual([
      0, 255, 0,
    ]);
  });
});

describe("drawing the clothes on a mannequin", () => {
  const shirtSkin = skinOf("shirt", "shirt_1182")?.shirt;
  const pantsSkin = skinOf("baggy_pants")?.pants;
  const hatIcon = skinOf("cowboy_hat")?.icon ?? noRect;
  const shirtLook = (rect: TSpriteRect | undefined, look: number) => {
    const [x, y] = rect ?? noRect;

    return [x, y + look * 8, 8, 8] satisfies TSpriteRect;
  };

  it("draws the stand, and then in 1 draw over it, as the game: the body with the shoes, the pants, the shirt and its mask, the arms, the hat and the arms again", () => {
    mockTintCanvas();
    const clothes = turnOf(0)?.clothes;
    const [pantsX, pantsY] = clothes?.pants.offset ?? [0, 0];
    const [shirtX, shirtY] = clothes?.shirt.offset ?? [0, 0];
    const { calls, draws, fromItems } = drawsOf([
      mannequinOn(0),
      boots,
      pants,
      shirt,
      hat,
    ]);

    expect(draws.map(({ layer }) => layer)).toEqual(["item", "held"]);
    expect(calls.map((call) => call.slice(1))).toEqual([
      atTop(clothes?.stand),
      fromCopy(clothes?.body),
      fromCopy(pantsSkin?.frames[3], pantsX, pantsY),
      atTop(shirtLook(shirtSkin?.plain, 0), shirtX, shirtY),
      fromCopy(shirtLook(shirtSkin?.mask, 0), shirtX, shirtY),
      fromCopy(clothes?.arms),
      [...hatIcon, 158, 298, 20, 20],
      fromCopy(clothes?.arms),
    ]);
    expect(fromItems).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
      true,
      false,
    ]);
    expect(calls[5]?.[0]).toBe(calls[7]?.[0]);
  });

  it("draws the clothes of the plan at the depth of the hat, also with no hat", () => {
    mockTintCanvas();
    const withHat = drawsOf([mannequinOn(0), hat]).draws;
    const withShirt = drawsOf([mannequinOn(0), shirt]).draws;

    expect(withShirt.map(({ depth }) => depth)).toEqual(
      withHat.map(({ depth }) => depth),
    );
  });

  it("mirrors the pants in their place in the left turn, and draws the shirt look of the turn, with no arms over a hat in the back turn", () => {
    mockTintCanvas();
    const left = turnOf(1)?.clothes;
    const back = turnOf(2)?.clothes;
    const [shirtX, shirtY] = back?.shirt.offset ?? [0, 0];

    expect(
      drawsOf([mannequinOn(0, { turn: 1 }), pants]).calls.find(
        (call) => call.at(-1) === "flipped",
      ),
    ).toBeDefined();
    expect(left?.pants.flipped).toBe(true);

    const { calls } = drawsOf([mannequinOn(0, { turn: 2 }), shirt, hat]);

    expect(calls.map((call) => call.slice(1))).toEqual([
      atTop(back?.stand),
      fromCopy(back?.body),
      atTop(shirtLook(shirtSkin?.plain, 3), shirtX, shirtY),
      fromCopy(shirtLook(shirtSkin?.mask, 3), shirtX, shirtY),
      fromCopy(back?.arms),
      [...hatIcon.slice(0, 1), hatIcon[1] + 60, 20, 20, 158, 297, 20, 20],
    ]);
  });

  it("keeps the look of an empty mannequin and of a mannequin with only a hat", () => {
    const [sx, sy, width, height] = turnOf(0)?.sprite ?? noRect;
    const [ax, ay] = turnOf(0)?.arms ?? noRect;

    expect(
      drawsOf([mannequinOn(0)]).calls.map((call) => call.slice(1)),
    ).toEqual([[sx, sy, width, height, 160, 304, width, height]]);
    expect(
      drawsOf([mannequinOn(0), hat]).calls.map((call) => call.slice(1)),
    ).toEqual([
      [sx, sy, width, height, 160, 304, width, height],
      [...hatIcon, 158, 298, 20, 20],
      [ax, ay, 16, 32, 160, 304, 16, 32],
    ]);
  });

  it("recolours the key pixels of the body and the arms: each pixel takes its colour, not mixed", () => {
    const pixels = new Uint8ClampedArray(16 * 32 * 4).fill(9);
    const putImageData = vi.fn<(data: ImageData) => void>();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      getImageData: () => ({ data: pixels.slice() }),
      putImageData,
    } as unknown as CanvasRenderingContext2D);

    drawsOf([mannequinOn(0), boots]);

    const [body] = putImageData.mock.calls.map(([{ data }]) => data);
    const shoes = skinOf("work_boots")?.boots?.shoes ?? [];
    const keys = turnOf(0)?.clothes?.bodyKeys ?? [];
    const [x, y, key] = keys[0] ?? [0, 0, 0];
    const index = (y * 16 + x) * 4;

    expect(keys.every(([, , shoe]) => shoe >= 3)).toBe(true);
    expect(Array.from(body?.slice(index, index + 4) ?? [])).toEqual(
      shoes[key - 3],
    );
    expect(body?.[0]).toBe(9);
  });

  it("draws a prismatic shirt in the colour of the time, from a tinted copy for each frame", () => {
    const { context } = mockTintCanvas();
    const prismatic = wornOn("prismatic_shirt", "shirt", 3);

    drawsOf([mannequinOn(0), prismatic], { time: 0 });
    drawsOf([mannequinOn(0), prismatic], { time: 4500 });

    expect(
      context.putImageData.mock.calls.map((call: unknown[]) => call[0]),
    ).toEqual(
      expect.arrayContaining([
        { data: Uint8ClampedArray.from([255, 0, 0, 255]) },
        { data: Uint8ClampedArray.from([0, 255, 0, 255]) },
      ]),
    );
  });

  it("draws a thing in hand with what the mannequin wears on the date, in 1 stack", () => {
    mockTintCanvas();
    const plan = byTile([mannequinOn(0), hat, boots]);
    const { draws, fromItems } = drawsOf([wornOn("shirt", "shirt", 5)], {
      holders: plan,
    });

    expect(draws).toEqual([expect.objectContaining({ layer: "held" })]);
    expect(draws[0]).not.toHaveProperty("place");
    expect(fromItems).toEqual([false, true, false, false, true, false]);
  });

  it("leaves the stack of a mannequin that the hand dresses to the draw of the hand, and draws its stand, but keeps the stack of another mannequin", () => {
    mockTintCanvas();
    const otherTile = { x: tile.x + 2, y: tile.y };
    const other = [
      thing("mannequin_m", otherTile, 0),
      thing("cowboy_hat", otherTile, 3, { slot: "hat" }),
    ];
    const hand = byTile([wornOn("shirt", "shirt", 5)]);
    const { calls, draws } = drawsOf([mannequinOn(0), hat, ...other], {
      hand,
    });

    expect(draws.map(({ layer }) => layer)).toEqual(["item", "item", "held"]);
    expect(calls[0]?.slice(1)).toEqual(atTop(turnOf(0)?.clothes?.stand));
    expect(calls.slice(1)).toEqual(drawsOf(other).calls);
  });

  it("draws only the thing that an erase takes, on its own", () => {
    mockTintCanvas();
    const plan = byTile([mannequinOn(0), hat, shirt, boots]);
    const shirtCalls = drawsOf([shirt], { holders: plan }).calls;
    const bootsCalls = drawsOf([boots], { holders: plan }).calls;
    const shoeKeys = (turnOf(0)?.clothes?.bodyKeys ?? []).filter(
      ([, , key]) => key >= 3,
    ).length;

    expect(shirtCalls).toHaveLength(2);
    expect(bootsCalls).toHaveLength(shoeKeys);
    expect(bootsCalls.every((call) => call[3] === 1 && call[4] === 1)).toBe(
      true,
    );
  });

  it("draws the only thing that a mannequin wears on its own when an erase takes it, with no body and no arms", () => {
    mockTintCanvas();
    const [shirtX, shirtY] = turnOf(0)?.clothes?.shirt.offset ?? [0, 0];
    const { calls } = drawsOf([shirt], {
      holders: byTile([mannequinOn(0), shirt]),
    });

    expect(calls.map((call) => call.slice(1))).toEqual([
      atTop(shirtLook(shirtSkin?.plain, 0), shirtX, shirtY),
      fromCopy(shirtLook(shirtSkin?.mask, 0), shirtX, shirtY),
    ]);
  });
});
