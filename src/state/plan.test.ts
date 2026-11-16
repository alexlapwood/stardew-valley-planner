import { planBush } from "../__helpers__/bushes";
import { makeTestFarmMapFile } from "../__mocks__/testFarmMap";
import { parseFarmMap } from "../helpers/farmMap";
import {
  defaultPlanName,
  groupPlansByFarm,
  type IPlan,
  makePlanId,
  newFarmData,
  newFarmDataFrom,
  noFarmStart,
  planFileName,
  planNameFromFileName,
  readStoredPlan,
  type TFarmPlants,
  toStoredPlan,
} from "./plan";

const parsnip: IPlantedCrop = {
  cropId: "parsnip",
  datePlanted: 0,
  type: "crop",
  x: 5,
  y: 3,
};

// The large bush at 40, 20 ends on day 9.
const plan: IPlan = {
  ...newFarmData("beach"),
  crops: {
    3: { 5: [parsnip] },
    20: { 40: [planBush("large", { x: 40, y: 20 }, { dateDestroyed: 9 })] },
  },
  date: 30,
  greenhouseRepair: { datePlaced: 12 },
  houseUpgrades: [{ datePlaced: 4, level: 1 }],
  id: "plan-1",
  name: "My farm",
  petBowlPaints: [{ datePainted: 6, skin: "stone_pet_bowl" }],
};

function fence(skin: string, x: number, y: number): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId: "fence",
    skin,
    type: "equipment",
    x,
    y,
  };
}

function grassOn(equipmentId: string, x: number): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin: equipmentId,
    type: "equipment",
    x,
    y: 1,
  };
}

describe("Plan", () => {
  describe("makePlanId", () => {
    it("makes a different ID each time", () => {
      const ids = new Set(Array.from({ length: 50 }, makePlanId));

      expect(ids.size).toBe(50);
    });

    it("makes an ID of 32 hex digits", () => {
      expect(makePlanId()).toMatch(/^[\da-f]{32}$/u);
    });
  });

  describe("newFarmData", () => {
    it("starts an empty plan on day 0 with no buildings, no house upgrades, no greenhouse repair and no pet bowl paints", () => {
      expect(newFarmData("hilltop")).toStrictEqual({
        buildings: [],
        crops: {},
        date: 0,
        equipment: {},
        farm: "hilltop",
        houseUpgrades: [],
        petBowlPaints: [],
      });
    });

    it("puts the start of the farm on the plan from day 0: a finished starter building and the items", () => {
      const start: IFarmStart = {
        buildings: [{ building: "coop", x: 54, y: 9 }],
        items: [
          { item: "fence", skin: "wood_fence", x: 62, y: 12 },
          { item: "fence", skin: "gate", x: 62, y: 13 },
          { item: "fence", skin: "wood_fence", x: 61, y: 20 },
        ],
      };

      expect(newFarmData("meadowlands", start)).toStrictEqual({
        buildings: [
          { buildingId: "coop", datePlaced: 0, starter: true, x: 54, y: 9 },
        ],
        crops: {},
        date: 0,
        equipment: {
          12: { 62: [fence("wood_fence", 62, 12)] },
          13: { 62: [fence("gate", 62, 13)] },
          20: { 61: [fence("wood_fence", 61, 20)] },
        },
        farm: "meadowlands",
        houseUpgrades: [],
        petBowlPaints: [],
      });
    });

    it("puts the trees and the grass of the map on the plan from day 0, with a starts-grown mark on each tree that is not young", () => {
      const plants: TFarmPlants = {
        bushes: [],
        grass: [
          { grass: "grass", x: 3, y: 1 },
          { grass: "blue_grass", x: 4, y: 1 },
        ],
        trees: [
          { treeId: "oak_tree", x: 5, y: 2 },
          { treeId: "pine_tree", x: 6, y: 2, young: true },
        ],
      };

      const { crops, equipment } = newFarmData("forest", noFarmStart, plants);

      expect(crops).toStrictEqual({
        2: {
          5: [
            {
              datePlanted: 0,
              startsGrown: true,
              treeId: "oak_tree",
              type: "tree",
              x: 5,
              y: 2,
            },
          ],
          6: [
            { datePlanted: 0, treeId: "pine_tree", type: "tree", x: 6, y: 2 },
          ],
        },
      });
      expect(equipment).toStrictEqual({
        1: {
          3: [grassOn("grass_starter", 3)],
          4: [grassOn("blue_grass_starter", 4)],
        },
      });
    });

    it("puts a young tree of the farm map on the plan with its own type and no starts-grown mark, as a random tree", () => {
      const file = makeTestFarmMapFile();
      file.farm.randomTrees = ["pine_tree"];
      file.farm.trees = { oak_tree: [[5, 2]], random: [[7, 2]] };
      file.farm.youngTrees = { maple_tree: [[6, 2]] };

      const { crops } = newFarmDataFrom("forest", parseFarmMap("young", file));

      expect(crops).toStrictEqual({
        2: {
          5: [
            {
              datePlanted: 0,
              startsGrown: true,
              treeId: "oak_tree",
              type: "tree",
              x: 5,
              y: 2,
            },
          ],
          6: [
            { datePlanted: 0, treeId: "maple_tree", type: "tree", x: 6, y: 2 },
          ],
          7: [
            { datePlanted: 0, treeId: "pine_tree", type: "tree", x: 7, y: 2 },
          ],
        },
      });
    });

    it("puts the bushes of the map on the plan from day 0, with their sizes and flags, beside the trees", () => {
      const bushes: IFarmBush[] = [
        { destroyable: true, size: "medium", x: 10, y: 4 },
        { destroyable: false, noShadow: true, size: "small", x: 12, y: 4 },
      ];
      const { crops } = newFarmData("forest", noFarmStart, {
        bushes,
        grass: [],
        trees: [{ treeId: "oak_tree", x: 14, y: 4 }],
      });

      expect(crops).toStrictEqual({
        4: {
          10: [
            {
              datePlanted: 0,
              destroyable: true,
              size: "medium",
              type: "bush",
              x: 10,
              y: 4,
            },
          ],
          12: [
            {
              datePlanted: 0,
              destroyable: false,
              noShadow: true,
              size: "small",
              type: "bush",
              x: 12,
              y: 4,
            },
          ],
          14: [
            {
              datePlanted: 0,
              startsGrown: true,
              treeId: "oak_tree",
              type: "tree",
              x: 14,
              y: 4,
            },
          ],
        },
      });
    });

    it("reads back a plan with the bushes, the trees and the grass of the map as it was saved", () => {
      const mapPlan: IPlan = {
        ...newFarmData("forest", noFarmStart, {
          bushes: [
            { destroyable: true, size: "large", x: 8, y: 2 },
            { destroyable: false, noShadow: true, size: "walnut", x: 1, y: 6 },
          ],
          grass: [{ grass: "grass", x: 3, y: 1 }],
          trees: [
            { treeId: "oak_tree", x: 5, y: 2 },
            { treeId: "maple_tree", x: 6, y: 2, young: true },
          ],
        }),
        id: "plan-3",
        name: "Woods",
      };
      const stored: unknown = JSON.parse(JSON.stringify(toStoredPlan(mapPlan)));

      expect(readStoredPlan(stored)).toEqual({ badItems: [], plan: mapPlan });
    });

    it("reads back a plan with a starter building as it was saved", () => {
      const starterPlan: IPlan = {
        ...newFarmData("meadowlands", {
          buildings: [{ building: "coop", x: 54, y: 9 }],
          items: [{ item: "fence", skin: "gate", x: 62, y: 13 }],
        }),
        id: "plan-2",
        name: "Cows",
      };
      const stored: unknown = JSON.parse(
        JSON.stringify(toStoredPlan(starterPlan)),
      );

      expect(readStoredPlan(stored)).toEqual({
        badItems: [],
        plan: starterPlan,
      });
    });
  });

  describe("defaultPlanName", () => {
    it("names the plan after the farm", () => {
      expect(
        defaultPlanName("beach", [{ name: "Standard Farm" }, { name: "Mine" }]),
      ).toBe("Beach Farm");
    });

    it("adds the next free number when a plan has the farm name", () => {
      expect(
        defaultPlanName("beach", [
          { name: "Beach Farm" },
          { name: "Beach Farm 2" },
          { name: "Beach Farm 4" },
        ]),
      ).toBe("Beach Farm 3");
    });
  });

  describe("planFileName", () => {
    it("names the file after the plan", () => {
      expect(planFileName({ name: "My farm" })).toBe("My farm.layout.json");
    });
  });

  describe("planNameFromFileName", () => {
    it.each([
      ["My farm.layout.json", "My farm"],
      ["My farm.LAYOUT.JSON", "My farm"],
      ["My farm.json", "My farm"],
      [" Spaced out .layout.json", "Spaced out"],
      ["My farm (1).layout.json", "My farm (1)"],
      ["notes.txt", "notes.txt"],
    ])("names the plan from %s as %s", (fileName, name) => {
      expect(planNameFromFileName(fileName, "standard")).toBe(name);
    });

    it("uses the farm name when the file name has no name", () => {
      expect(planNameFromFileName(".layout.json", "four_corners")).toBe(
        "Four Corners Farm",
      );
    });
  });

  describe("stored plans", () => {
    it("reads back a stored plan", () => {
      const stored: unknown = JSON.parse(JSON.stringify(toStoredPlan(plan)));

      expect(readStoredPlan(stored)).toEqual({ badItems: [], plan });
    });

    it("keeps the ID, the name, the farm type, the dated upgrades and the pet bowl paints", () => {
      expect(toStoredPlan(plan)).toMatchObject({
        farm: "beach",
        greenhouseRepair: { datePlaced: 12 },
        houseUpgrades: [{ datePlaced: 4, level: 1 }],
        id: "plan-1",
        name: "My farm",
        petBowlPaints: [{ datePainted: 6, skin: "stone_pet_bowl" }],
      });
    });

    it("does not read a stored plan with no ID or name", () => {
      const stored = toStoredPlan(plan);
      const theories = [
        { ...stored, id: undefined },
        { ...stored, id: 1 },
        { ...stored, name: undefined },
        { ...stored, name: null },
      ];

      theories.forEach((theory) => {
        expect(readStoredPlan(theory)).toBeUndefined();
      });
    });

    it("does not read a stored plan with no farm type", () => {
      expect(
        readStoredPlan({ ...toStoredPlan(plan), farm: undefined }),
      ).toBeUndefined();
    });
  });

  describe("groupPlansByFarm", () => {
    it("lists only the farms that have plans, in the game's farm order", () => {
      const plans = [
        { farm: "beach", id: "1", name: "Beach Farm" },
        { farm: "standard", id: "2", name: "Standard Farm" },
        { farm: "beach", id: "3", name: "Beach Farm" },
        { farm: "forest", id: "4", name: "Woods" },
      ] as const;

      expect(groupPlansByFarm(plans)).toEqual([
        { farm: "standard", plans: [plans[1]] },
        { farm: "forest", plans: [plans[3]] },
        { farm: "beach", plans: [plans[0], plans[2]] },
      ]);
    });

    it("lists nothing when there are no plans", () => {
      expect(groupPlansByFarm([])).toEqual([]);
    });
  });
});
