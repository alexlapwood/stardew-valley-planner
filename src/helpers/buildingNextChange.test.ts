import { buildings } from "../data/game/buildings.json";
import { getBuildingsNextChange } from "./buildingNextChange";
import type { IPlacedBuilding } from "./defaultBuildings";

const mill: IPlacedBuilding = {
  building: buildings.mill,
  buildingId: "mill",
  spot: { height: 2, width: 4, x: 10, y: 20 },
};

const fishPond: IPlacedBuilding = {
  building: buildings.fish_pond,
  buildingId: "fish_pond",
  spot: { height: 5, width: 5, x: 10, y: 20 },
};

describe("getBuildingsNextChange", () => {
  it("never changes with no animated buildings", () => {
    const coop: IPlacedBuilding = {
      building: buildings.coop,
      buildingId: "coop",
      spot: { height: 3, width: 6, x: 1, y: 1 },
    };

    expect(getBuildingsNextChange([coop], "spring")(0)).toBe(Infinity);
    expect(getBuildingsNextChange([], "spring")(0)).toBe(Infinity);
  });

  it.each([
    [0, 90],
    [90, 180],
    [935, 990],
  ])("changes for a mill after %i ms at %i ms", (time, next) => {
    expect(getBuildingsNextChange([mill, mill], "spring")(time)).toBe(next);
  });

  it.each([
    ["the next water frame", 0, 200],
    ["the next whole-pixel slide", 600, 667],
    ["the next float frame", 1240, 1250],
  ])("changes for a fish pond at %s: after %i ms at %i ms", (_, time, next) => {
    expect(getBuildingsNextChange([fishPond], "spring")(time)).toBe(next);
  });

  it("changes at the earliest change of all the buildings", () => {
    expect(getBuildingsNextChange([fishPond, mill], "spring")(100)).toBe(180);
  });
});
