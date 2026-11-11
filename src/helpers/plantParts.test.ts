import { testPlantParts } from "../__mocks__/testPlantAndFlames";
import {
  getPlantPieces,
  isStoredPlantParts,
  pickPlantParts,
} from "./plantParts";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

const { bottom, middle, top } = testPlantParts;

const sprites = (parts?: IPlantPartIndexes) =>
  getPlantPieces(testPlantParts, parts).map(({ sprite }) => sprite);

describe("getPlantPieces", () => {
  it("gives the bottom, then the middle and the top over it, each at its offset", () => {
    expect(
      getPlantPieces(testPlantParts, { bottom: 2, middle: 5, top: 7 }),
    ).toEqual([
      { offset: { x: 0, y: 0 }, sprite: bottom[2] },
      { offset: { x: -1, y: -8 }, sprite: middle[5] },
      { offset: { x: -1, y: -24 }, sprite: top[7] },
    ]);
  });

  it("gives the last part of each kind for the last place of each", () => {
    expect(sprites({ bottom: 15, middle: 23, top: 23 })).toEqual([
      bottom[15],
      middle[23],
      top[23],
    ]);
  });

  it("gives the first part of each kind for a plant with no parts", () => {
    expect(sprites()).toEqual([bottom[0], middle[0], top[0]]);
  });

  it("gives the first part of a kind for a place past its parts, and keeps the other parts", () => {
    expect(sprites({ bottom: 16, middle: 5, top: 7 })).toEqual([
      bottom[0],
      middle[5],
      top[7],
    ]);
    expect(sprites({ bottom: 2, middle: 25, top: 9000 })).toEqual([
      bottom[2],
      middle[0],
      top[0],
    ]);
  });
});

describe("pickPlantParts", () => {
  it("picks each part from the count of its kind", () => {
    const pick = vi.fn(
      (slot: keyof IPlantPartIndexes, count: number) =>
        count - { bottom: 1, middle: 2, top: 3 }[slot],
    );

    expect(pickPlantParts(testPlantParts, pick)).toEqual({
      bottom: 15,
      middle: 22,
      top: 21,
    });
    expect(pick.mock.calls).toEqual([
      ["bottom", 16],
      ["middle", 24],
      ["top", 24],
    ]);
  });
});

describe("isStoredPlantParts", () => {
  it("keeps 3 whole numbers from 0 on a plant, also past its parts", () => {
    [
      { bottom: 0, middle: 0, top: 0 },
      { bottom: 15, middle: 23, top: 23 },
      { bottom: 16, middle: 24, top: 9000 },
    ].forEach((parts) => {
      expect(isStoredPlantParts("cactus", "cactus", parts)).toBe(true);
    });
  });

  it("does not keep a value that is not 3 whole numbers from 0", () => {
    [
      { bottom: -1, middle: 0, top: 0 },
      { bottom: 0, middle: 1.5, top: 0 },
      { bottom: 0, middle: 0, top: "3" },
      { bottom: 0, middle: 0 },
      [0, 0, 0],
      7,
      "0,0,0",
      null,
    ].forEach((parts) => {
      expect(isStoredPlantParts("cactus", "cactus", parts)).toBe(false);
    });
  });

  it("does not keep parts for a thing that is not a plant", () => {
    const parts = { bottom: 0, middle: 0, top: 0 };

    expect(isStoredPlantParts("keg", "keg", parts)).toBe(false);
    expect(isStoredPlantParts("flooring", "stepping_stone_path", parts)).toBe(
      false,
    );
    expect(isStoredPlantParts("not_an_item", "not_an_item", parts)).toBe(false);
  });
});
