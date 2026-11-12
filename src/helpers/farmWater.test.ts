import { getCrabPotOffset, isFarmWater } from "./farmWater";

const tint: TRgba = [120, 200, 255, 127];
const tints = { fall: tint, spring: tint, summer: tint, winter: tint };

const exportedFarms = import.meta.glob<{ farm: { water: unknown } }>(
  "../../public/data/game/farms/*.json",
  { eager: true },
);

const exportedWater = (farm: string) => {
  const water =
    exportedFarms[`../../public/data/game/farms/${farm}.json`]?.farm.water;

  if (!isFarmWater(water)) {
    throw new Error(`The ${farm} farm has no farm water.`);
  }

  return water;
};

describe("isFarmWater", () => {
  it("takes the crab pot offsets of the tiles by the shore, which can have half a pixel", () => {
    expect(
      isFarmWater({
        crabPotOffsets: [{ offset: [0, -10.5], x: 3, y: 4 }],
        tints,
      }),
    ).toBe(true);
    expect(isFarmWater({ tints })).toBe(true);
  });

  it.each([
    ["an offset of 3 numbers", [{ offset: [0, 1, 2], x: 3, y: 4 }]],
    ["no offset", [{ x: 3, y: 4 }]],
    ["a tile that is not a whole tile", [{ offset: [0, 8], x: 3.5, y: 4 }]],
    ["a list that is not a list", { offset: [0, 8], x: 3, y: 4 }],
  ])("refuses crab pot offsets with %s", (_, crabPotOffsets) => {
    expect(isFarmWater({ crabPotOffsets, tints })).toBe(false);
  });

  it("takes the water of each exported farm", () => {
    Object.keys(exportedFarms).forEach((path) => {
      expect(isFarmWater(exportedFarms[path]?.farm.water)).toBe(true);
    });
  });
});

describe("getCrabPotOffset", () => {
  it("moves a pot away from the land next to it, as the game does on the Standard Farm (SV › CrabPot.updateOffset)", () => {
    const water = exportedWater("standard");

    expect(getCrabPotOffset(water, { x: 72, y: 28 })).toEqual([0, 8]);
    expect(getCrabPotOffset(water, { x: 70, y: 29 })).toEqual([8, 0]);
    expect(getCrabPotOffset(water, { x: 75, y: 30 })).toEqual([-8, 0]);
    expect(getCrabPotOffset(water, { x: 72, y: 33 })).toEqual([0, -10.5]);
  });

  it("does not move a pot on a tile with no land next to it", () => {
    expect(getCrabPotOffset({ tints }, { x: 1, y: 1 })).toEqual([0, 0]);
    expect(
      getCrabPotOffset(exportedWater("standard"), { x: 72, y: 30 }),
    ).toEqual([0, 0]);
  });
});
