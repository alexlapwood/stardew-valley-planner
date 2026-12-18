import { drawCallsOf } from "../__mocks__/testSprites";
import { buildings } from "../data/game/buildings.json";
import {
  drawBuildingBackgrounds,
  getBackgroundPieces,
} from "./buildingBackgrounds";
import { createSpriteList } from "./sprites";

const petBowl = buildings.pet_bowl;

const spot: IFarmSpot = { height: 2, width: 2, x: 53, y: 7 };

describe("getBackgroundPieces", () => {
  it("has the base of the pet bowl from the game, in each season and in each skin", () => {
    const hay = petBowl.skins?.hay_pet_bowl?.sprite.backgroundLayers?.[0];

    expect(getBackgroundPieces(petBowl, "spring")).toEqual([
      { offset: { x: 0, y: 0 }, sprite: [128, 1984, 32, 32] },
    ]);
    expect(getBackgroundPieces(petBowl, "winter")[0].sprite).toEqual([
      224, 1984, 32, 32,
    ]);
    expect(getBackgroundPieces(petBowl, "fall", "hay_pet_bowl")).toEqual([
      { offset: { x: 0, y: 0 }, sprite: hay?.seasons?.fall },
    ]);
  });

  it("gives no pieces for a building with no background layers", () => {
    expect(getBackgroundPieces(buildings.farmhouse, "spring")).toEqual([]);
  });
});

describe("drawBuildingBackgrounds", () => {
  it("draws each base at its offset from the top-left of the spot, in the look of its building", () => {
    const { list, target } = createSpriteList("plan");
    const image = document.createElement("canvas");
    const stone = petBowl.skins?.stone_pet_bowl?.sprite.backgroundLayers?.[0];

    drawBuildingBackgrounds(
      target,
      image,
      [
        {
          building: petBowl,
          buildingId: "pet_bowl",
          lookKey: "pet_bowl",
          spot,
        },
        {
          building: petBowl,
          buildingId: "pet_bowl",
          lookKey: "stone_pet_bowl",
          spot: { ...spot, x: 2, y: 3 },
        },
        { building: buildings.coop, buildingId: "coop", spot },
      ],
      "summer",
    );

    expect(drawCallsOf(list).map(([, ...args]) => args)).toEqual([
      [160, 1984, 32, 32, 53 * 16, 7 * 16, 32, 32],
      [...(stone?.seasons?.summer ?? []), 2 * 16, 3 * 16, 32, 32],
    ]);
  });
});
