import { planBush } from "../__helpers__/bushes";
import { testFarmMap as farmMap } from "../__mocks__/testFarmMap";
import type { ICurrentItems } from "./itemPlacement";
import { planRegionErase } from "./regionErase";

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

const planOfBushes = (...bushes: IPlantedBush[]) =>
  planWith({ currentCrops: { 40: { 20: bushes } } });

const onTile = ({ x, y }: IFarmTile) => ({ x1: x, x2: x, y1: y, y2: y });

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

  describe("with a thing that ended an earlier thing", () => {
    it("keeps the end of a Keg put down before a later Chest on its tile, when the erase takes the Chest out of the plan", () => {
      const laterChest = chest(21, 20);
      const keg = { ...chest(21, 5), equipmentId: "keg", skin: "keg" };
      const plan = planWith({
        currentEquipment: { 40: { 21: [laterChest, keg] } },
      });

      const erase = planRegionErase(
        plan,
        farmMap,
        onTile({ x: 21, y: 40 }),
        20,
      );

      expect(erase.erasedItems).toEqual([laterChest]);
      expect(erase.equipment).toEqual({ 40: { 21: [endedOn(keg, 20)] } });
      expect(keg.dateDestroyed).toBeUndefined();
    });

    describe("on grass under a later barn", () => {
      // The barn at 34, 47 covers x 34-40 and y 47-50.
      const barn: IPlannedBuilding = {
        buildingId: "barn",
        datePlaced: 20,
        x: 34,
        y: 47,
      };
      const grass: IInstalledEquipment = {
        ...chest(35, 5, 48),
        equipmentId: "grass_starter",
        skin: "grass_starter",
      };
      const plan = planWith({
        currentBuildings: [barn],
        currentEquipment: { 48: { 35: [grass] } },
      });
      const onGrass = onTile(grass);

      it("ends the grass on the day of the barn, when the erase takes the barn out of the plan on that day", () => {
        const erase = planRegionErase(plan, farmMap, onGrass, 20);

        expect(erase.erasedBuildings).toEqual([barn]);
        expect(erase.buildings).toEqual([]);
        expect(erase.equipment).toEqual({ 48: { 35: [endedOn(grass, 20)] } });
      });

      it("changes nothing for the grass when the erase ends the barn on a later day", () => {
        const erase = planRegionErase(plan, farmMap, onGrass, 25);

        expect(erase.buildings).toEqual([endedOn(barn, 25)]);
        expect(erase.equipment).toBe(plan.currentEquipment);
      });
    });
  });

  describe("a bush of the farm map", () => {
    // The medium bush covers 20, 40 and 21, 40.
    const medium = planBush("medium", { x: 20, y: 40 });
    const onBush = { x1: 21, x2: 21, y1: 40, y2: 40 };

    it("takes the bush out of the plan with an erase on day 0, its start day, from any tile of the bush", () => {
      const erase = planRegionErase(planOfBushes(medium), farmMap, onBush, 0);

      expect(erase.erasedItems).toEqual([medium]);
      expect(erase.crops).toEqual({ 40: { 20: [] } });
    });

    it("ends the bush on the day of a later erase, as a tree", () => {
      const erase = planRegionErase(planOfBushes(medium), farmMap, onBush, 10);

      expect(erase.crops).toEqual({
        40: { 20: [{ ...medium, dateDestroyed: 10 }] },
      });
    });

    it("moves the end to the day of an earlier erase", () => {
      const ended = { ...medium, dateDestroyed: 28 };
      const erase = planRegionErase(planOfBushes(ended), farmMap, onBush, 4);

      expect(erase.crops).toEqual({
        40: { 20: [{ ...medium, dateDestroyed: 4 }] },
      });
    });

    it.each([10, 15])(
      "does not bring an erased bush back with a 2nd erase on day %i, on or after its end",
      (date) => {
        const plan = planOfBushes({ ...medium, dateDestroyed: 10 });
        const erase = planRegionErase(plan, farmMap, onBush, date);

        expect(erase.erasedItems).toEqual([]);
        expect(erase.crops).toBe(plan.currentCrops);
      },
    );

    it("does not touch a bush when the region covers only the rows that its sprite covers", () => {
      const erase = planRegionErase(
        planOfBushes(medium),
        farmMap,
        { ...onBush, y1: 39, y2: 39 },
        10,
      );

      expect(erase.erasedItems).toEqual([]);
    });

    it("leaves a bush that the game cannot cut, on every day", () => {
      const fixed = { ...medium, destroyable: false };
      const plan = planOfBushes(fixed);

      expect(
        [0, 10].map(
          (date) => planRegionErase(plan, farmMap, onBush, date).crops,
        ),
      ).toEqual([plan.currentCrops, plan.currentCrops]);
    });

    it("takes the crop on the tile of an erased bush on the day of its end", () => {
      const crop = parsnip(21, 5);
      const plan = planWith({
        currentCrops: {
          40: { 20: [{ ...medium, dateDestroyed: 5 }], 21: [crop] },
        },
      });
      const erase = planRegionErase(plan, farmMap, region, 5);

      expect(erase.erasedItems).toEqual([crop]);
      expect(erase.crops[40][20]).toBe(plan.currentCrops[40][20]);
    });
  });
});
