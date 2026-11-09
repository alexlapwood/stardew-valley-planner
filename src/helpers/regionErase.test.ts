import { makeTestFarmMapFile } from "../__mocks__/testFarmMap";
import { decodeFarmMap } from "./farmMap";
import type { ICurrentItems } from "./itemPlacement";
import { planRegionErase } from "./regionErase";

// The medium bush covers 20, 40 and 21, 40.
const medium: IFarmBush = { destroyable: true, size: "medium", x: 20, y: 40 };

const file = makeTestFarmMapFile();
file.farm.bushes = [medium];
const farmMap = decodeFarmMap("bushes", file);

const region = { x1: 19, x2: 22, y1: 40, y2: 40 };

function parsnip(x: number, datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", x, y: 40 };
}

function chest(x: number, dateInstalled: number, y = 40): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId: "chest",
    skin: "chest",
    type: "equipment",
    x,
    y,
  };
}

function woodFloor(x: number, y: number): IInstalledEquipment {
  return { ...chest(x, 0, y), equipmentId: "flooring", skin: "wood_floor" };
}

const endedOn = <T extends TFarmItem | IPlannedBuilding>(
  thing: T,
  dateDestroyed: number,
): T => ({ ...thing, dateDestroyed });

function planWith(more: Partial<ICurrentItems>): ICurrentItems {
  return {
    currentBuildings: [],
    currentCrops: {},
    currentCutBushes: [],
    currentEquipment: {},
    ...more,
  };
}

// The Wrapper is a rug.
const rugAt = (x: number, y: number) => ({
  ...chest(x, 0, y),
  equipmentId: "wrapper",
  skin: "wrapper",
});

function eraseOn(plan: ICurrentItems, { x, y }: IFarmTile) {
  const erase = planRegionErase(
    plan,
    farmMap,
    { x1: x, x2: x, y1: y, y2: y },
    3,
  );

  return {
    plan: planWith({
      currentBuildings: erase.buildings,
      currentCrops: erase.crops,
      currentEquipment: erase.equipment,
    }),
    taken: [...erase.erasedBuildings, ...erase.erasedItems],
  };
}

function takenInTurn(plan: ICurrentItems, tile: IFarmTile, turns: number) {
  return Array.from({ length: turns }).reduce<{
    plan: ICurrentItems;
    taken: (IPlannedBuilding | TFarmItem)[][];
  }>(
    (turn) => {
      const next = eraseOn(turn.plan, tile);

      return { plan: next.plan, taken: [...turn.taken, next.taken] };
    },
    { plan, taken: [] },
  ).taken;
}

describe("planRegionErase", () => {
  it("leaves the plan that it reads as it is, because the preview runs it for each frame", () => {
    const crop = parsnip(19, 0);
    const item = chest(22, 0);
    const plan = planWith({
      currentCrops: { 40: { 19: [crop] } },
      currentEquipment: { 40: { 22: [item] } },
    });

    const erase = planRegionErase(plan, farmMap, region, 3);

    expect(erase.crops[40][19]).toEqual([{ ...crop, dateDestroyed: 3 }]);
    expect(erase.equipment[40][22]).toEqual([{ ...item, dateDestroyed: 3 }]);
    expect(plan.currentCrops).toEqual({ 40: { 19: [parsnip(19, 0)] } });
    expect(plan.currentEquipment).toEqual({ 40: { 22: [chest(22, 0)] } });
  });

  it("takes only the top thing of each tile of the region: the item on a floor, a floor, a crop and a barn on a floor", () => {
    // The barn at 34, 47 covers x 34-40 and y 47-50.
    const barn: IPlannedBuilding = {
      buildingId: "barn",
      datePlaced: 0,
      x: 34,
      y: 47,
    };
    const crop = { ...parsnip(32, 0), y: 50 };
    const itemOnFloor = chest(30, 0, 50);
    const plan = planWith({
      currentBuildings: [barn],
      currentCrops: { 50: { 32: [crop] } },
      currentEquipment: {
        50: {
          30: [woodFloor(30, 50), itemOnFloor],
          31: [woodFloor(31, 50)],
          34: [woodFloor(34, 50)],
        },
      },
    });

    const erase = planRegionErase(
      plan,
      farmMap,
      { x1: 30, x2: 34, y1: 50, y2: 50 },
      3,
    );

    expect(erase.equipment).toEqual({
      50: {
        30: [woodFloor(30, 50), endedOn(itemOnFloor, 3)],
        31: [endedOn(woodFloor(31, 50), 3)],
        34: [woodFloor(34, 50)],
      },
    });
    expect(erase.crops).toEqual({ 50: { 32: [endedOn(crop, 3)] } });
    expect(erase.buildings).toEqual([endedOn(barn, 3)]);
    expect(erase.erasedItems).toEqual([itemOnFloor, woodFloor(31, 50), crop]);
  });

  it("takes a Cabin as a whole when it is the top of 1 tile of the region, with the item on its open corner", () => {
    // The Cabin at 30, 30 takes items on its corner at 30, 32.
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      datePlaced: 0,
      x: 30,
      y: 30,
    };
    const item = chest(30, 0, 32);
    const plan = planWith({
      currentBuildings: [cabin],
      currentEquipment: { 32: { 30: [item] } },
    });

    const onCorner = planRegionErase(
      plan,
      farmMap,
      { x1: 30, x2: 30, y1: 32, y2: 32 },
      3,
    );
    const withCabinTile = planRegionErase(
      plan,
      farmMap,
      { x1: 30, x2: 31, y1: 32, y2: 32 },
      3,
    );

    expect(onCorner.erasedBuildings).toEqual([]);
    expect(onCorner.erasedItems).toEqual([item]);
    expect(withCabinTile.erasedBuildings).toEqual([cabin]);
    expect(withCabinTile.erasedItems).toEqual([item]);
  });

  it("erases the buildings and the house upgrade in the region on the same day, with no rules for Robin", () => {
    // The farmhouse of the test farm covers x 59-67 and y 12-16.
    const silo: IPlannedBuilding = {
      buildingId: "silo",
      datePlaced: 0,
      x: 68,
      y: 14,
    };
    const erase = planRegionErase(
      planWith({
        currentBuildings: [silo],
        currentHouseUpgrades: [{ datePlaced: 2, level: 1 }],
      }),
      farmMap,
      { x1: 66, x2: 68, y1: 14, y2: 14 },
      2,
    );

    expect(erase.fixed.houseUpgrades).toEqual([]);
    expect(erase.erasedBuildings).toEqual([silo]);
  });

  describe("with a piece of furniture", () => {
    // The Oak Table at 30, 44 covers x 30-31 and y 44-45.
    const table: IInstalledEquipment = {
      ...chest(30, 0, 44),
      equipmentId: "oak_table",
      skin: "oak_table",
    };
    const floor = woodFloor(31, 45);
    const plan = planWith({
      currentEquipment: { 44: { 30: [table] }, 45: { 31: [floor] } },
    });
    const onFarCorner = { x1: 31, x2: 31, y1: 45, y2: 45 };

    it("takes the whole piece as 1 layer from any tile of its box, and leaves the floor under it", () => {
      const erase = planRegionErase(plan, farmMap, onFarCorner, 3);

      expect(erase.erasedItems).toEqual([table]);
      expect(erase.equipment).toEqual({
        44: { 30: [endedOn(table, 3)] },
        45: { 31: [floor] },
      });
    });

    it("takes the floor under the piece with the next erase", () => {
      const first = planRegionErase(plan, farmMap, onFarCorner, 3);
      const second = planRegionErase(
        planWith({ currentEquipment: first.equipment }),
        farmMap,
        onFarCorner,
        3,
      );

      expect(second.erasedItems).toEqual([floor]);
    });

    it("takes the piece 1 time when the region covers many tiles of its box, and takes it out of the plan on its start day", () => {
      const erase = planRegionErase(
        plan,
        farmMap,
        { x1: 30, x2: 31, y1: 44, y2: 45 },
        0,
      );

      expect(erase.erasedItems).toEqual([table]);
      expect(erase.equipment).toEqual({ 44: { 30: [] }, 45: { 31: [floor] } });
    });
  });

  describe("with a turned piece of furniture", () => {
    // The Mahogany Dining Table at 30, 44 covers x 30-31 and y 44-47 in its
    // side turn, and x 30-34 and y 44-45 at its front.
    const table: IInstalledEquipment = {
      ...chest(30, 0, 44),
      equipmentId: "mahogany_dining_table",
      skin: "mahogany_dining_table",
      turn: 1,
    };
    const plan = planWith({ currentEquipment: { 44: { 30: [table] } } });
    const erasedOn = (x: number, y: number) =>
      planRegionErase(plan, farmMap, { x1: x, x2: x, y1: y, y2: y }, 3)
        .erasedItems;

    it("takes the piece from any tile of its turned box", () => {
      [
        [30, 44],
        [31, 45],
        [30, 46],
        [31, 47],
      ].forEach(([x, y]) => {
        expect(erasedOn(x, y)).toEqual([table]);
      });
    });

    it("does not take the piece from a tile of its front box only", () => {
      expect(erasedOn(32, 44)).toEqual([]);
      expect(erasedOn(34, 45)).toEqual([]);
    });
  });

  describe("with a rug", () => {
    it("takes a chair, then the rug under it, then the floor under the rug", () => {
      const chair = {
        ...chest(30, 0, 44),
        equipmentId: "oak_chair",
        skin: "oak_chair",
      };
      const rug = rugAt(30, 44);
      const floor = woodFloor(30, 44);
      const plan = planWith({
        currentEquipment: { 44: { 30: [floor, rug, chair] } },
      });

      expect(takenInTurn(plan, { x: 30, y: 44 }, 4)).toEqual([
        [chair],
        [rug],
        [floor],
        [],
      ]);
    });

    it("takes a crop, then the rug under it", () => {
      const crop = { ...parsnip(30, 0), y: 44 };
      const rug = rugAt(30, 44);
      const plan = planWith({
        currentCrops: { 44: { 30: [crop] } },
        currentEquipment: { 44: { 30: [rug] } },
      });

      expect(takenInTurn(plan, { x: 30, y: 44 }, 2)).toEqual([[crop], [rug]]);
    });

    it("takes a building on a rug, then the rug", () => {
      // The barn at 34, 47 covers x 34-40 and y 47-50.
      const barn: IPlannedBuilding = {
        buildingId: "barn",
        datePlaced: 0,
        x: 34,
        y: 47,
      };
      const rug = rugAt(35, 48);
      const plan = planWith({
        currentBuildings: [barn],
        currentEquipment: { 48: { 35: [rug] } },
      });

      expect(takenInTurn(plan, { x: 35, y: 48 }, 2)).toEqual([[barn], [rug]]);
    });
  });

  it("gives a bush back on the date of its cut when the same erase takes the crop off its tile", () => {
    const plan = planWith({
      currentCrops: { 40: { 21: [parsnip(21, 5)] } },
      currentCutBushes: [{ dateCut: 5, x: 20, y: 40 }],
    });

    expect(planRegionErase(plan, farmMap, region, 5).bushes).toEqual({
      backTiles: [
        { x: 20, y: 40 },
        { x: 21, y: 40 },
      ],
      cutBushes: [],
      cutTiles: [],
    });
  });
});
