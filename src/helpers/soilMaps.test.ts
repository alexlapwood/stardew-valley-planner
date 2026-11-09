import { mergeDeep } from "immutable";

import { testFarmMap } from "../__mocks__/testFarmMap";
import { getSoilMap, getWateredSoilMap } from "./soilMaps";

function soilTiles(soilMap: (number | undefined)[][]) {
  return [...soilMap.keys()].flatMap((x) =>
    [...(soilMap[x] ?? []).keys()]
      .filter((y) => soilMap[x][y] === 0)
      .map((y) => [x, y]),
  );
}

function thing(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
): IInstalledEquipment {
  return { dateInstalled: 0, equipmentId, skin, type: "equipment", x, y };
}

const parsnipOn = (x: number, y: number): IPlantedCrop => ({
  cropId: "parsnip",
  dateDestroyed: 3,
  datePlanted: 0,
  type: "crop",
  x,
  y,
});

describe("getSoilMap", () => {
  it("creates a soil map from the current farm items", () => {
    const currentCrops: IFarmCrops = {
      0: {
        0: [
          {
            cropId: "parsnip",
            datePlanted: 0,
            type: "crop",
            x: 0,
            y: 0,
          },
        ],
      },
    };
    const currentEquipment: IFarmEquipment = {
      3: {
        3: [
          {
            dateInstalled: 0,
            equipmentId: "sprinkler",
            skin: "sprinkler",
            type: "equipment",
            x: 3,
            y: 3,
          },
          {
            dateInstalled: 0,
            equipmentId: "sprinkler",
            skin: "quality_sprinkler",
            type: "equipment",
            x: 3,
            y: 3,
          },
          {
            dateInstalled: 0,
            equipmentId: "sprinkler",
            skin: "iridium_sprinkler",
            type: "equipment",
            x: 3,
            y: 3,
          },
        ],
      },
    };

    let farmItems: IFarmItems<Array<IPlantedCrop | IInstalledEquipment>> = {};

    farmItems = mergeDeep(farmItems, currentCrops);
    farmItems = mergeDeep(farmItems, currentEquipment);

    const actual = getSoilMap(farmItems, 0, testFarmMap);

    expect(actual).toMatchSnapshot();
  });

  it("does not return soil under paths", () => {
    const currentEquipment: IFarmEquipment = {
      0: {
        0: [
          {
            dateInstalled: 0,
            equipmentId: "sprinkler",
            skin: "sprinkler",
            type: "equipment",
            x: 0,
            y: 0,
          },
          {
            dateInstalled: 0,
            equipmentId: "flooring",
            skin: "wood_floor",
            type: "equipment",
            x: 0,
            y: 0,
          },
        ],
      },
    };

    let farmItems: IFarmEquipment = {};

    farmItems = mergeDeep(farmItems, currentEquipment);

    const actual = getSoilMap(farmItems, 0, testFarmMap);

    expect(actual).toMatchSnapshot();
  });

  describe("on rugs", () => {
    // The basic sprinkler at 5, 6 waters 5,5 4,6 6,6 and 5,7: a rug with a
    // crop, a rug with no crop, a floor and a keg. The rug with a crop at
    // 3, 5 is out of its range.
    const farmItems: IFarmItems<TFarmItem[]> = {
      5: {
        3: [parsnipOn(3, 5), thing("wrapper", "wrapper", 3, 5)],
        5: [parsnipOn(5, 5), thing("wrapper", "wrapper", 5, 5)],
      },
      6: {
        4: [thing("aluminum_can", "aluminum_can", 4, 6)],
        5: [thing("sprinkler", "sprinkler", 5, 6)],
        6: [thing("flooring", "wood_floor", 6, 6)],
      },
      7: { 5: [thing("keg", "keg", 5, 7)] },
    };
    const soilAndWateredOn = (date: number) =>
      [getSoilMap, getWateredSoilMap].map((getMap) =>
        soilTiles(getMap(farmItems, date, testFarmMap)),
      );

    it("has no soil and no watered soil on a rug in a sprinkler range with no crop on it, as on a floor or an item", () => {
      expect(soilAndWateredOn(0)).toEqual([
        [
          [3, 5],
          [5, 5],
        ],
        [[5, 5]],
      ]);
    });

    it("keeps the soil and the watered soil of a crop on a rug in a sprinkler range", () => {
      expect(soilAndWateredOn(0)).toEqual([
        expect.arrayContaining([[5, 5]]),
        [[5, 5]],
      ]);
    });

    it("keeps only the dry soil of a crop on a rug out of a sprinkler range", () => {
      expect(soilAndWateredOn(0)).toEqual([
        expect.arrayContaining([[3, 5]]),
        expect.not.arrayContaining([[3, 5]]),
      ]);
    });

    it("has no soil on a rug in a sprinkler range on a day after the crop on it", () => {
      expect(soilAndWateredOn(3)).toEqual([[], []]);
    });
  });

  describe("under trees", () => {
    // The basic sprinkler waters the 4 tiles beside it: 5,4 4,5 6,5 and 5,6.
    const sprinkler: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "sprinkler",
      skin: "sprinkler",
      type: "equipment",
      x: 5,
      y: 5,
    };
    const apple: IPlantedTree = {
      dateDestroyed: 10,
      datePlanted: 0,
      treeId: "apple",
      type: "tree",
      x: 5,
      y: 4,
    };
    const teaBush: IPlantedTree = {
      datePlanted: 3,
      treeId: "tea_bush",
      type: "tree",
      x: 6,
      y: 5,
    };
    const parsnipUnderTeaBush: IPlantedCrop = {
      cropId: "parsnip",
      dateDestroyed: 3,
      datePlanted: 0,
      type: "crop",
      x: 6,
      y: 5,
    };
    const plantedItems: IFarmItems<TFarmItem[]> = {
      4: { 5: [apple] },
      5: { 6: [parsnipUnderTeaBush, teaBush] },
    };
    const farmItems = mergeDeep(plantedItems, { 5: { 5: [sprinkler] } });

    it.each([
      ["getSoilMap", getSoilMap],
      ["getWateredSoilMap", getWateredSoilMap],
    ])(
      "%s has no soil on a tree or tea bush tile on the days the tree is there",
      (_, getMap) => {
        expect(soilTiles(getMap(farmItems, 5, testFarmMap))).toEqual([
          [4, 5],
          [5, 6],
        ]);
        expect(soilTiles(getMap(farmItems, 2, testFarmMap))).toEqual([
          [4, 5],
          [5, 6],
          [6, 5],
        ]);
        expect(soilTiles(getMap(farmItems, 10, testFarmMap))).toEqual([
          [4, 5],
          [5, 4],
          [5, 6],
        ]);
      },
    );

    it("waters only the sprinkler range, not the crop tiles", () => {
      expect(
        soilTiles(
          getWateredSoilMap(
            { 0: { 0: [{ ...parsnipUnderTeaBush, x: 0, y: 0 }] } },
            1,
            testFarmMap,
          ),
        ),
      ).toEqual([]);
    });
  });
});
