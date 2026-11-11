import { testFlame } from "../__mocks__/testPlantAndFlames";
import {
  getFlame,
  getFlamePiece,
  getFlamesNextChange,
  getItemFlame,
  getShownFlames,
} from "./torchFlame";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

function placed(
  equipmentId: string,
  x: number,
  y: number,
  fields: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: equipmentId,
    type: "equipment",
    x,
    y,
    ...fields,
  };
}

describe("getFlame", () => {
  it("gives the flame of each torch, and no flame for a thing with no flame", () => {
    expect(getFlame(placed("jungle_torch", 1, 1))).toBe(testFlame);
    expect(getFlame(placed("plain_torch", 1, 1))).toBe(testFlame);
    expect(getFlame(placed("stump_torch", 1, 1))).toBe(testFlame);
    expect(getFlame(placed("keg", 1, 1))).toBeUndefined();
    expect(getFlame(placed("cactus", 1, 1))).toBeUndefined();
  });
});

const frameAt = (time: number) => getFlamePiece(testFlame, time).sprite;

describe("getFlamePiece", () => {
  it("gives the frame of the time, in a loop of 4 frames of 100 ms", () => {
    expect([0, 99, 100, 250, 399, 400, 1234].map(frameAt)).toEqual([
      testFlame.frames[0],
      testFlame.frames[0],
      testFlame.frames[1],
      testFlame.frames[2],
      testFlame.frames[3],
      testFlame.frames[0],
      testFlame.frames[0],
    ]);
  });

  it("puts the flame on whole pixels", () => {
    expect(getFlamePiece(testFlame, 0).offset).toEqual({ x: 3, y: -18 });
  });
});

describe("getFlamesNextChange", () => {
  it("changes at each frame of the flames", () => {
    const nextChange = getFlamesNextChange([testFlame, testFlame]);

    expect([0, 50, 100, 399].map(nextChange)).toEqual([100, 100, 200, 400]);
  });

  it("does not change with no flame", () => {
    expect(getFlamesNextChange([])(0)).toBe(Infinity);
  });
});

function plan(...things: IInstalledEquipment[]) {
  const currentEquipment: IFarmEquipment = {};

  things.forEach((thing) => {
    currentEquipment[thing.y] = {
      ...currentEquipment[thing.y],
      [thing.x]: [...(currentEquipment[thing.y]?.[thing.x] ?? []), thing],
    };
  });

  return { currentCrops: {}, currentEquipment };
}

describe("getShownFlames", () => {
  it("gives the flame of a torch that is on the farm on the date", () => {
    expect(getShownFlames(plan(placed("plain_torch", 1, 1)), 5)).toEqual([
      testFlame,
    ]);
  });

  it("gives no flame for a torch that is not on the farm on the date, or a thing with no flame", () => {
    expect(
      getShownFlames(
        plan(
          placed("plain_torch", 1, 1, { dateInstalled: 6 }),
          placed("stump_torch", 2, 1, { dateDestroyed: 5 }),
          placed("keg", 3, 1),
        ),
        5,
      ),
    ).toEqual([]);
  });

  it("gives no flame for a torch that a later thing on its tile ends", () => {
    const keg = placed("keg", 1, 1, { dateInstalled: 3 });

    expect(getShownFlames(plan(placed("plain_torch", 1, 1), keg), 5)).toEqual(
      [],
    );
  });
});

describe("getItemFlame", () => {
  it("gives the flame of a torch in hand, also with no skin in hand", () => {
    expect(
      getItemFlame({
        id: "plain_torch",
        skin: "plain_torch",
        type: "equipment",
      }),
    ).toBe(testFlame);
    expect(getItemFlame({ id: "stump_torch", type: "equipment" })).toBe(
      testFlame,
    );
  });

  it("gives no flame for a thing with no flame, a thing that is not an item, or an empty hand", () => {
    expect(getItemFlame({ id: "keg", type: "equipment" })).toBeUndefined();
    expect(getItemFlame({ id: "parsnip", type: "crop" })).toBeUndefined();
    expect(getItemFlame(undefined)).toBeUndefined();
  });
});
