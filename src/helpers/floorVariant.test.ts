import { isStoredVariant } from "./floorVariant";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

describe("isStoredVariant", () => {
  it("keeps a whole number from 0 to 15 on a Stepping Stone", () => {
    [0, 7, 15].forEach((variant) => {
      expect(isStoredVariant("flooring", "stepping_stone_path", variant)).toBe(
        true,
      );
    });
  });

  it("does not keep a number past 15, or a value that is not a whole number", () => {
    [-1, 16, 2.5, "3", null, true].forEach((variant) => {
      expect(isStoredVariant("flooring", "stepping_stone_path", variant)).toBe(
        false,
      );
    });
  });

  it("does not keep a variant for a thing that is not a random floor", () => {
    expect(isStoredVariant("flooring", "wood_floor", 3)).toBe(false);
    expect(isStoredVariant("keg", "keg", 0)).toBe(false);
    expect(isStoredVariant("cactus", "cactus", 0)).toBe(false);
    expect(isStoredVariant("not_an_item", "not_an_item", 0)).toBe(false);
  });
});
