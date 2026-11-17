import { equipmentForRegion } from "../helpers/equipmentPlacement";
import { readFarmData, toSavedFarmData } from "./farmData";

vi.mock("../data/game/items.json", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../data/game/items.json")>();
  const { withPlantAndFlames } =
    await import("../__mocks__/testPlantAndFlames");

  return { ...original, items: withPlantAndFlames(original.items) };
});

const validCrop = {
  cropId: "parsnip",
  dateDestroyed: 4,
  datePlanted: 0,
  type: "crop",
  x: 5,
  y: 3,
};

const validEquipment = {
  dateInstalled: 0,
  equipmentId: "sprinkler",
  skin: "iridium_sprinkler",
  type: "equipment",
  x: 7,
  y: 3,
};

const petBowlPaints: IPlannedPaint[] = [
  { datePainted: 4, skin: "hay_pet_bowl" },
];

function farmFile(fields: Record<string, unknown> = {}) {
  return {
    buildings: [],
    crops: {},
    date: 0,
    equipment: {},
    farm: "beach",
    houseUpgrades: [],
    petBowlPaints,
    version: 8,
    ...fields,
  };
}

function farmWithCrop(crop: unknown) {
  return farmFile({ crops: { 3: { 5: [crop] } } });
}

function farmWithEquipment(equipment: unknown) {
  return farmFile({ equipment: { 3: { 7: [equipment] } } });
}

const tableAt37: IInstalledEquipment = {
  dateInstalled: 0,
  equipmentId: "oak_table",
  skin: "oak_table",
  type: "equipment",
  x: 7,
  y: 3,
};

function heldAt37(equipmentId: string, more = {}) {
  return {
    dateInstalled: 2,
    equipmentId,
    skin: equipmentId,
    slot: "held",
    type: "equipment",
    x: 7,
    y: 3,
    ...more,
  };
}

function farmWithHeld(held: unknown) {
  return farmFile({ equipment: { 3: { 7: [tableAt37, held] } } });
}

function farmWith(...cells: unknown[]) {
  return farmFile({ equipment: { 3: { 7: cells } } });
}

function textSignAt37(
  more: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    dateInstalled: 2,
    equipmentId: "sign",
    skin: "text_sign",
    type: "equipment",
    x: 7,
    y: 3,
    ...more,
  };
}

const firstCellOf = (equipment: unknown) =>
  readFarmData(farmWithEquipment(equipment))?.data.equipment[3][7][0];

function withoutField(cell: Record<string, unknown>, field: string) {
  return Object.fromEntries(
    Object.entries(cell).filter(([key]) => key !== field),
  );
}

function isGoodFarm(value: unknown) {
  return readFarmData(value)?.badItems.length === 0;
}

describe("Farm data", () => {
  describe("readFarmData", () => {
    it("accepts a valid farm", () => {
      const farm = farmFile({
        crops: {
          3: {
            5: [validCrop, { ...validCrop, dateDestroyed: undefined }],
            6: [{ ...validCrop, cropId: "cauliflower", x: 6 }],
          },
        },
        date: 12,
        equipment: {
          3: {
            7: [validEquipment],
            8: [
              {
                ...validEquipment,
                equipmentId: "fence",
                skin: "hardwood_fence",
                x: 8,
              },
            ],
          },
          4: {
            7: [
              {
                ...validEquipment,
                equipmentId: "scarecrow",
                skin: "deluxe_scarecrow",
                y: 4,
              },
            ],
          },
        },
      });

      expect(readFarmData(farm)).toEqual({
        badItems: [],
        data: {
          buildings: [],
          crops: farm.crops,
          date: 12,
          equipment: farm.equipment,
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        },
      });
    });

    it("accepts a farm with no crops or equipment", () => {
      expect(isGoodFarm(farmFile())).toBe(true);
    });

    it("does not read a farm with an unknown version", () => {
      const theories = [3, 9, undefined, "8"];

      theories.forEach((theory) => {
        expect(readFarmData(farmFile({ version: theory }))).toBeUndefined();
      });
    });

    it("does not read a farm with no farm type or an unknown farm type", () => {
      const theories = [undefined, "", "Beach", "toString", 1];

      theories.forEach((theory) => {
        expect(readFarmData(farmFile({ farm: theory }))).toBeUndefined();
      });
    });

    it("does not read a value that is not a farm", () => {
      const theories = [null, [], farmFile({ date: "0" })];

      theories.forEach((theory) => {
        expect(readFarmData(theory)).toBeUndefined();
      });
    });

    describe("pet bowl paints", () => {
      const hay = { datePainted: 0, skin: "hay_pet_bowl" };
      const stone = { datePainted: 9, skin: "stone_pet_bowl" };
      const noSkin = { datePainted: 20, skin: "pet_bowl" };

      it("keeps the paints of the fixed pet bowl in date order, from the first day", () => {
        const result = readFarmData(
          farmFile({ petBowlPaints: [hay, stone, noSkin] }),
        );

        expect(result?.data.petBowlPaints).toEqual([hay, stone, noSkin]);
        expect(result?.badItems).toEqual([]);
      });

      it("has no paints when the file has none, and does not read old looks", () => {
        const result = readFarmData(
          farmFile({
            looks: { petBowl: "stone_pet_bowl" },
            petBowlPaints: undefined,
          }),
        );

        expect(result?.data.petBowlPaints).toEqual([]);
        expect(result?.data).not.toHaveProperty("looks");
        expect(result?.badItems).toEqual([]);
      });

      it.each([
        ["a skin of another building", { ...stone, skin: "log_cabin" }],
        ["a skin that is not known", { ...stone, skin: "gold_pet_bowl" }],
        ["a day before the paint before it", { ...stone, datePainted: 0 }],
        ["a day before the first day", { ...hay, datePainted: -1 }],
        ["a day that is not whole", { ...stone, datePainted: 9.5 }],
        ["a date that is not a number", { ...stone, datePainted: "9" }],
        ["no skin", { datePainted: 9 }],
        ["not a record", "stone_pet_bowl"],
      ])("drops %s, keeps the other paints, and reports it", (_, bad) => {
        const result = readFarmData(
          farmFile({ petBowlPaints: [hay, bad, noSkin] }),
        );

        expect(result?.data.petBowlPaints).toEqual([hay, noSkin]);
        expect(result?.badItems).toEqual([
          { path: "petBowlPaints[1]", value: bad },
        ]);
      });

      it("drops paints that are not a list, and reports them", () => {
        const result = readFarmData(farmFile({ petBowlPaints: hay }));

        expect(result?.data.petBowlPaints).toEqual([]);
        expect(result?.badItems).toEqual([
          { path: "petBowlPaints", value: hay },
        ]);
      });
    });

    describe("house upgrades", () => {
      const kitchen = { datePlaced: 3, level: 1 };
      const nursery = { datePlaced: 6, level: 2 };

      it("has no house upgrades when the file has none", () => {
        expect(
          readFarmData(farmFile({ houseUpgrades: undefined }))?.data
            .houseUpgrades,
        ).toEqual([]);
      });

      it("keeps each level in order, on or after the date of the level before it", () => {
        const sameDay = { ...nursery, datePlaced: 3 };
        const result = readFarmData(
          farmFile({ houseUpgrades: [kitchen, nursery] }),
        );

        expect(result?.data.houseUpgrades).toEqual([kitchen, nursery]);
        expect(result?.badItems).toEqual([]);
        expect(
          readFarmData(farmFile({ houseUpgrades: [kitchen, sameDay] }))?.data
            .houseUpgrades,
        ).toEqual([kitchen, sameDay]);
      });

      it.each([
        ["a level that skips one", [{ ...nursery, datePlaced: 3 }]],
        [
          "a level before the level below it",
          [kitchen, { ...nursery, datePlaced: 2 }],
        ],
        [
          "a level the game does not have",
          [
            kitchen,
            nursery,
            { datePlaced: 9, level: 3 },
            { datePlaced: 12, level: 4 },
          ],
        ],
        [
          "a date that is not a number",
          [kitchen, { ...nursery, datePlaced: "6" }],
        ],
        ["no level", [kitchen, { datePlaced: 6 }]],
      ])(
        "drops %s and the levels after it, and reports them",
        (_, houseUpgrades) => {
          const result = readFarmData(farmFile({ houseUpgrades }));
          const goodCount = result?.data.houseUpgrades.length ?? 0;

          expect(result?.data.houseUpgrades).toEqual(
            houseUpgrades.slice(0, goodCount),
          );
          expect(result?.badItems.map(({ path }) => path)).toEqual(
            houseUpgrades
              .slice(goodCount)
              .map((__, index) => `houseUpgrades[${goodCount + index}]`),
          );
          expect(goodCount).toBeLessThan(houseUpgrades.length);
        },
      );

      it("drops house upgrades that are not a list, and reports them", () => {
        const result = readFarmData(farmFile({ houseUpgrades: kitchen }));

        expect(result?.data.houseUpgrades).toEqual([]);
        expect(result?.badItems).toEqual([
          { path: "houseUpgrades", value: kitchen },
        ]);
      });
    });

    describe("greenhouse repair", () => {
      it("keeps the repair day", () => {
        const result = readFarmData(
          farmFile({ greenhouseRepair: { datePlaced: 20 } }),
        );

        expect(result?.data.greenhouseRepair).toEqual({ datePlaced: 20 });
        expect(result?.badItems).toEqual([]);
      });

      it("has no repair when the file has none", () => {
        expect(readFarmData(farmFile())?.data).not.toHaveProperty(
          "greenhouseRepair",
        );
      });

      it.each([[20], [{ datePlaced: "20" }], [null]])(
        "drops a bad repair %j, and reports it",
        (greenhouseRepair) => {
          const result = readFarmData(farmFile({ greenhouseRepair }));

          expect(result?.data).not.toHaveProperty("greenhouseRepair");
          expect(result?.badItems).toEqual([
            { path: "greenhouseRepair", value: greenhouseRepair },
          ]);
        },
      );
    });

    it("drops only the bad cells and keeps the good ones", () => {
      const farm = farmFile({
        crops: { 3: { 5: [validCrop, { ...validCrop, cropId: "nope" }] } },
      });

      const result = readFarmData(farm);

      expect(result?.data.crops).toEqual({ 3: { 5: [validCrop] } });
      expect(result?.badItems).toEqual([
        { path: "crops[3][5][1]", value: { ...validCrop, cropId: "nope" } },
      ]);
    });

    it("rejects a farm when a row or a tile is not the right shape", () => {
      const theories = [
        farmFile({ crops: { 3: [] } }),
        farmFile({ crops: { 3: { 5: validCrop } } }),
        farmFile({ equipment: { 3: null } }),
        farmFile({ equipment: { 3: { 7: {} } } }),
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(theory)).toBe(false);
      });
    });

    it("rejects a crop cell that is not an object", () => {
      const theories = [null, "parsnip", 5, [validCrop]];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithCrop(theory))).toBe(false);
      });
    });

    it("rejects a crop cell with a field of the wrong type", () => {
      const theories = [
        { ...validCrop, cropId: 1 },
        { ...validCrop, dateDestroyed: "4" },
        { ...validCrop, datePlanted: "0" },
        { ...validCrop, datePlanted: null },
        { ...validCrop, type: "equipment" },
        { ...validCrop, x: "5" },
        { ...validCrop, y: 3.5 },
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithCrop(theory))).toBe(false);
      });
    });

    it("rejects a crop cell with a missing field", () => {
      const theories = ["cropId", "datePlanted", "type", "x", "y"];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithCrop(withoutField(validCrop, theory)))).toBe(
          false,
        );
      });
    });

    it("rejects a crop cell with an unknown crop id", () => {
      const theories = ["not_a_crop", "", "toString", "__proto__", "cactus"];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithCrop({ ...validCrop, cropId: theory }))).toBe(
          false,
        );
      });
    });

    it("keeps a crop cell with a crop that regrows in every season", () => {
      expect(
        isGoodFarm(farmWithCrop({ ...validCrop, cropId: "cactus_fruit" })),
      ).toBe(true);
    });

    it("rejects a crop cell that is not at its own tile", () => {
      const theories = [
        { ...validCrop, x: 6 },
        { ...validCrop, y: 4 },
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithCrop(theory))).toBe(false);
      });
    });

    describe("tree cells", () => {
      const validTree = {
        dateDestroyed: 40,
        datePlanted: 2,
        treeId: "apple",
        type: "tree",
        x: 5,
        y: 3,
      };

      it("keeps a tree cell of each tree in the game data, with or without a destroyed date", () => {
        const theories = [
          "apple",
          "apricot",
          "banana",
          "cherry",
          "mango",
          "orange",
          "peach",
          "pomegranate",
          "tea_bush",
        ];

        theories.forEach((theory) => {
          expect(
            isGoodFarm(farmWithCrop({ ...validTree, treeId: theory })),
          ).toBe(true);
        });
        expect(
          isGoodFarm(farmWithCrop(withoutField(validTree, "dateDestroyed"))),
        ).toBe(true);
      });

      it("keeps crops and trees on the same tile in plan order", () => {
        const farm = farmFile({ crops: { 3: { 5: [validCrop, validTree] } } });

        expect(readFarmData(farm)).toEqual({
          badItems: [],
          data: {
            buildings: [],
            crops: { 3: { 5: [validCrop, validTree] } },
            date: 0,
            equipment: {},
            farm: "beach",
            houseUpgrades: [],
            petBowlPaints,
          },
        });
      });

      it("drops a tree cell with an unknown tree id, and reports it", () => {
        const theories = ["not_a_tree", "", "toString", "__proto__", "parsnip"];

        theories.forEach((theory) => {
          const badTree = { ...validTree, treeId: theory };
          const result = readFarmData(farmWithCrop(badTree));

          expect(result?.data.crops).toEqual({ 3: { 5: [] } });
          expect(result?.badItems).toEqual([
            { path: "crops[3][5][0]", value: badTree },
          ]);
        });
      });

      it("rejects a tree cell with a field of the wrong type", () => {
        const theories = [
          { ...validTree, treeId: 1 },
          { ...validTree, dateDestroyed: "40" },
          { ...validTree, datePlanted: "2" },
          { ...validTree, datePlanted: null },
          { ...validTree, type: "crop" },
          { ...validTree, x: "5" },
          { ...validTree, y: 3.5 },
        ];

        theories.forEach((theory) => {
          expect(isGoodFarm(farmWithCrop(theory))).toBe(false);
        });
      });

      it("rejects a tree cell with a missing field", () => {
        const theories = ["treeId", "datePlanted", "type", "x", "y"];

        theories.forEach((theory) => {
          expect(
            isGoodFarm(farmWithCrop(withoutField(validTree, theory))),
          ).toBe(false);
        });
      });

      it("rejects a tree cell that is not at its own tile", () => {
        const theories = [
          { ...validTree, x: 6 },
          { ...validTree, y: 4 },
        ];

        theories.forEach((theory) => {
          expect(isGoodFarm(farmWithCrop(theory))).toBe(false);
        });
      });

      const mapOak = {
        datePlanted: 0,
        startsGrown: true,
        treeId: "oak_tree",
        type: "tree",
        x: 5,
        y: 3,
      };

      it("keeps the starts-grown mark of a wild tree of the map on day 0, and saves it as it is", () => {
        const read = readFarmData(farmWithCrop(mapOak));

        if (read === undefined) {
          throw new Error("The farm file is not valid");
        }

        const saved: unknown = JSON.parse(toSavedFarmData(read.data));

        expect(read.badItems).toEqual([]);
        expect(read.data.crops).toEqual({ 3: { 5: [mapOak] } });
        expect(saved).toMatchObject({ crops: { 3: { 5: [mapOak] } } });
      });

      it.each([
        ["a mark that is not true", { ...mapOak, startsGrown: false }],
        ["a mark on a later day", { ...mapOak, datePlanted: 3 }],
        ["a mark on a fruit tree", { ...mapOak, treeId: "apple" }],
      ])("drops a tree cell with %s, and reports it", (_, badTree) => {
        expect(readFarmData(farmWithCrop(badTree))?.badItems).toEqual([
          { path: "crops[3][5][0]", value: badTree },
        ]);
      });

      const plannedOak = {
        datePlanted: 4,
        plantOrder: 7,
        treeId: "oak_tree",
        type: "tree",
        x: 5,
        y: 3,
      };

      it("keeps the plant order of a wild tree, and saves it as it is", () => {
        const read = readFarmData(farmWithCrop(plannedOak));

        if (read === undefined) {
          throw new Error("The farm file is not valid");
        }

        const saved: unknown = JSON.parse(toSavedFarmData(read.data));

        expect(read.badItems).toEqual([]);
        expect(read.data.crops).toEqual({ 3: { 5: [plannedOak] } });
        expect(saved).toMatchObject({
          crops: { 3: { 5: [{ plantOrder: 7 }] } },
        });
      });

      it.each([
        ["below 0", -1],
        ["that is not whole", 1.5],
        ["that is not a number", "7"],
      ])(
        "drops a tree cell with a plant order %s, and reports it",
        (_, plantOrder) => {
          const badTree = { ...plannedOak, plantOrder };

          expect(readFarmData(farmWithCrop(badTree))?.badItems).toEqual([
            { path: "crops[3][5][0]", value: badTree },
          ]);
        },
      );
    });

    describe("buildings", () => {
      const barn = { buildingId: "barn", datePlaced: 3, x: 10, y: 12 };

      it("keeps the buildings in plan order, with or without a destroyed date", () => {
        const buildings = [
          barn,
          { ...barn, buildingId: "coop", dateDestroyed: 40, x: 20 },
          { ...barn, buildingId: "shipping_bin", y: 0 },
        ];

        expect(readFarmData(farmFile({ buildings }))).toEqual({
          badItems: [],
          data: {
            buildings,
            crops: {},
            date: 0,
            equipment: {},
            farm: "beach",
            houseUpgrades: [],
            petBowlPaints,
          },
        });
      });

      it("keeps each building that the game can build from the ground", () => {
        const theories = [
          "shed",
          "cabin",
          "gold_clock",
          "island_obelisk",
          "junimo_hut",
          "pet_bowl",
          "stable",
          "well",
        ];

        theories.forEach((theory) => {
          expect(
            isGoodFarm(
              farmFile({ buildings: [{ ...barn, buildingId: theory }] }),
            ),
          ).toBe(true);
        });
      });

      it("keeps a starter building on day 0, with its upgrades from day 0", () => {
        const starterCoop = {
          buildingId: "coop",
          datePlaced: 0,
          starter: true,
          upgrades: [{ buildingId: "big_coop", datePlaced: 0 }],
          x: 54,
          y: 9,
        };

        expect(
          readFarmData(farmFile({ buildings: [starterCoop] }))?.data.buildings,
        ).toEqual([starterCoop]);
        expect(isGoodFarm(farmFile({ buildings: [starterCoop] }))).toBe(true);
      });

      it("does not read a farm with no list of buildings", () => {
        const theories = [undefined, null, {}, "barn"];

        theories.forEach((theory) => {
          expect(readFarmData(farmFile({ buildings: theory }))).toBeUndefined();
        });
      });

      it("drops only the bad buildings and reports them", () => {
        const theories = [
          null,
          "barn",
          [barn],
          { ...barn, buildingId: "farmhouse" },
          { ...barn, buildingId: "greenhouse" },
          { ...barn, buildingId: "not_a_building" },
          { ...barn, buildingId: "toString" },
          { ...barn, buildingId: "big_barn" },
          { ...barn, buildingId: 1 },
          withoutField(barn, "buildingId"),
          withoutField(barn, "datePlaced"),
          withoutField(barn, "x"),
          { ...barn, datePlaced: "3" },
          { ...barn, dateDestroyed: "40" },
          { ...barn, x: -1 },
          { ...barn, y: 2.5 },
          { ...barn, datePlaced: 0, starter: false },
          { ...barn, datePlaced: 0, starter: "true" },
          { ...barn, starter: true },
        ];

        const result = readFarmData(
          farmFile({ buildings: [barn, ...theories] }),
        );

        expect(result?.data.buildings).toEqual([barn]);
        expect(result?.badItems).toEqual(
          theories.map((value, index) => ({
            path: `buildings[${index + 1}]`,
            value,
          })),
        );
      });

      const bigBarn = { buildingId: "big_barn", datePlaced: 6 };
      const deluxeBarn = { buildingId: "deluxe_barn", datePlaced: 8 };

      it("keeps the upgrades of a building in order, also on the same date, and a demolish after the last one", () => {
        const buildings = [
          { ...barn, upgrades: [bigBarn, deluxeBarn] },
          {
            ...barn,
            dateDestroyed: 9,
            upgrades: [bigBarn, deluxeBarn],
            x: 20,
          },
          {
            ...barn,
            upgrades: [
              { ...bigBarn, datePlaced: 3 },
              { ...deluxeBarn, datePlaced: 3 },
            ],
            x: 30,
          },
        ];

        const result = readFarmData(farmFile({ buildings }));

        expect(result?.data.buildings).toEqual(buildings);
        expect(result?.badItems).toEqual([]);
      });

      it("drops a bad upgrade and the upgrades after it, keeps the building and reports each one", () => {
        const theories: [string, unknown[], unknown[]][] = [
          ["not a record", [bigBarn, "deluxe_barn"], [bigBarn]],
          ["with no date", [{ buildingId: "big_barn" }, deluxeBarn], []],
          [
            "of a building that is not known",
            [{ ...bigBarn, buildingId: "nope" }],
            [],
          ],
          ["that skips a tier", [{ ...deluxeBarn, datePlaced: 6 }], []],
          ["of another building", [{ ...bigBarn, buildingId: "big_coop" }], []],
          [
            "before the building",
            [{ ...bigBarn, datePlaced: 2 }, deluxeBarn],
            [],
          ],
          [
            "before the upgrade below it",
            [bigBarn, { ...deluxeBarn, datePlaced: 5 }],
            [bigBarn],
          ],
        ];

        theories.forEach(([, upgrades, kept]) => {
          const result = readFarmData(
            farmFile({ buildings: [{ ...barn, upgrades }] }),
          );
          const badItems = upgrades.slice(kept.length).map((value, index) => ({
            path: `buildings[0].upgrades[${index + kept.length}]`,
            value,
          }));

          expect(result?.data.buildings).toEqual([
            kept.length === 0 ? barn : { ...barn, upgrades: kept },
          ]);
          expect(result?.badItems).toEqual(badItems);
        });
      });

      it("drops an upgrade on or after the day the building is demolished", () => {
        const result = readFarmData(
          farmFile({
            buildings: [
              { ...barn, dateDestroyed: 8, upgrades: [bigBarn, deluxeBarn] },
            ],
          }),
        );

        expect(result?.data.buildings).toEqual([
          { ...barn, dateDestroyed: 8, upgrades: [bigBarn] },
        ]);
        expect(result?.badItems).toEqual([
          { path: "buildings[0].upgrades[1]", value: deluxeBarn },
        ]);
      });

      it("keeps the building and reports upgrades that are not a list", () => {
        const result = readFarmData(
          farmFile({ buildings: [{ ...barn, upgrades: "big_barn" }] }),
        );

        expect(result?.data.buildings).toEqual([barn]);
        expect(result?.badItems).toEqual([
          { path: "buildings[0].upgrades", value: "big_barn" },
        ]);
      });

      describe("skins and paints", () => {
        const cabin = { buildingId: "cabin", datePlaced: 3, x: 10, y: 12 };
        const plank = { datePainted: 4, skin: "plank_cabin" };
        const noSkin = { datePainted: 9, skin: "cabin" };

        it("keeps the skin of the order and the paints after the order day, in date order", () => {
          const buildings = [
            { ...cabin, paints: [plank, noSkin], skin: "log_cabin" },
            { ...cabin, dateDestroyed: 10, paints: [plank, noSkin], x: 20 },
          ];

          const result = readFarmData(farmFile({ buildings }));

          expect(result?.data.buildings).toEqual(buildings);
          expect(result?.badItems).toEqual([]);
        });

        it("keeps no skin for the look with no skin", () => {
          const result = readFarmData(
            farmFile({ buildings: [{ ...cabin, skin: "cabin" }] }),
          );

          expect(result?.data.buildings).toStrictEqual([cabin]);
          expect(result?.badItems).toEqual([]);
        });

        it.each([
          ["a skin of another building", "hay_pet_bowl"],
          ["a skin that is not known", "gold_cabin"],
          ["a skin that is not a string", 2],
        ])(
          "drops %s, keeps the building with no skin, and reports it",
          (_, skin) => {
            const result = readFarmData(
              farmFile({ buildings: [{ ...cabin, skin }] }),
            );

            expect(result?.data.buildings).toStrictEqual([cabin]);
            expect(result?.badItems).toEqual([
              { path: "buildings[0].skin", value: skin },
            ]);
          },
        );

        it("drops the skin and the paints of a building that has no skins", () => {
          const result = readFarmData(
            farmFile({
              buildings: [{ ...barn, paints: [plank], skin: "plank_cabin" }],
            }),
          );

          expect(result?.data.buildings).toStrictEqual([barn]);
          expect(result?.badItems).toEqual([
            { path: "buildings[0].skin", value: "plank_cabin" },
            { path: "buildings[0].paints[0]", value: plank },
          ]);
        });

        it.each([
          ["a paint on the order day", { ...plank, datePainted: 3 }],
          ["a paint before the order day", { ...plank, datePainted: 2 }],
          ["a paint before the paint before it", { ...noSkin, datePainted: 4 }],
          [
            "a paint with a skin of another building",
            { ...noSkin, skin: "hay_pet_bowl" },
          ],
          ["a paint with no date", { skin: "cabin" }],
        ])("drops %s, keeps the other paints, and reports it", (_, bad) => {
          const result = readFarmData(
            farmFile({ buildings: [{ ...cabin, paints: [plank, bad] }] }),
          );

          expect(result?.data.buildings).toEqual([
            { ...cabin, paints: [plank] },
          ]);
          expect(result?.badItems).toEqual([
            { path: "buildings[0].paints[1]", value: bad },
          ]);
        });

        it("drops a paint on or after the demolish day", () => {
          const result = readFarmData(
            farmFile({
              buildings: [
                { ...cabin, dateDestroyed: 9, paints: [plank, noSkin] },
              ],
            }),
          );

          expect(result?.data.buildings).toEqual([
            { ...cabin, dateDestroyed: 9, paints: [plank] },
          ]);
          expect(result?.badItems).toEqual([
            { path: "buildings[0].paints[1]", value: noSkin },
          ]);
        });

        it("keeps the building and reports paints that are not a list", () => {
          const result = readFarmData(
            farmFile({ buildings: [{ ...cabin, paints: plank }] }),
          );

          expect(result?.data.buildings).toStrictEqual([cabin]);
          expect(result?.badItems).toEqual([
            { path: "buildings[0].paints", value: plank },
          ]);
        });
      });
    });

    it("rejects an equipment cell that is not an object", () => {
      const theories = [null, "sprinkler", 5, [validEquipment]];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithEquipment(theory))).toBe(false);
      });
    });

    it("rejects an equipment cell with a field of the wrong type", () => {
      const theories = [
        { ...validEquipment, dateDestroyed: "4" },
        { ...validEquipment, dateInstalled: "0" },
        { ...validEquipment, equipmentId: 1 },
        { ...validEquipment, skin: 2 },
        { ...validEquipment, type: "crop" },
        { ...validEquipment, x: null },
        { ...validEquipment, y: "3" },
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithEquipment(theory))).toBe(false);
      });
    });

    it("rejects an equipment cell with a missing field", () => {
      const theories = [
        "dateInstalled",
        "equipmentId",
        "skin",
        "type",
        "x",
        "y",
      ];

      theories.forEach((theory) => {
        expect(
          isGoodFarm(farmWithEquipment(withoutField(validEquipment, theory))),
        ).toBe(false);
      });
    });

    it("rejects an equipment cell with an unknown equipment id", () => {
      const theories = ["not_equipment", "", "toString", "__proto__"];

      theories.forEach((theory) => {
        expect(
          isGoodFarm(
            farmWithEquipment({ ...validEquipment, equipmentId: theory }),
          ),
        ).toBe(false);
      });
    });

    it("rejects an equipment cell with a skin the equipment does not have", () => {
      const theories = [
        { ...validEquipment, equipmentId: "sprinkler", skin: "scarecrow" },
        { ...validEquipment, equipmentId: "keg", skin: "toString" },
        { ...validEquipment, equipmentId: "keg", skin: "" },
        { ...withoutField(validEquipment, "skin"), skinIndex: 2 },
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithEquipment(theory))).toBe(false);
      });
    });

    it("rejects an equipment cell that is not at its own tile", () => {
      const theories = [
        { ...validEquipment, x: 8 },
        { ...validEquipment, y: 4 },
      ];

      theories.forEach((theory) => {
        expect(isGoodFarm(farmWithEquipment(theory))).toBe(false);
      });
    });

    describe("floor variants", () => {
      const steppingStone = {
        ...validEquipment,
        equipmentId: "flooring",
        skin: "stepping_stone_path",
      };

      it("keeps a variant from 0 to 15", () => {
        [0, 7, 15].forEach((variant) => {
          const cell = { ...steppingStone, variant };

          expect(readFarmData(farmWithEquipment(cell))?.data.equipment).toEqual(
            { 3: { 7: [cell] } },
          );
        });
      });

      it("drops a variant that is not a whole number from 0 to 15, and keeps the cell", () => {
        const theories = [-1, 16, 2.5, "3", null, true];

        theories.forEach((theory) => {
          expect(
            readFarmData(
              farmWithEquipment({ ...steppingStone, variant: theory }),
            ),
          ).toEqual({
            badItems: [],
            data: {
              buildings: [],
              crops: {},
              date: 0,
              equipment: { 3: { 7: [steppingStone] } },
              farm: "beach",
              houseUpgrades: [],
              petBowlPaints,
            },
          });
        });
      });

      it("does not add a variant to a cell that has none", () => {
        const cell = readFarmData(farmWithEquipment(steppingStone))?.data
          .equipment[3][7][0];

        expect(cell).toEqual(steppingStone);
        expect(cell).not.toHaveProperty("variant");
      });

      it("drops a variant of a thing with 1 look, and keeps the cell", () => {
        const read = readFarmData(
          farmWithEquipment({ ...validEquipment, variant: 3 }),
        );

        expect(read?.badItems).toEqual([]);
        expect(read?.data.equipment).toEqual({ 3: { 7: [validEquipment] } });
      });
    });

    // The test cactus has 16 bottoms, 24 middles and 24 tops.
    describe("cactus parts", () => {
      const cactus = {
        ...validEquipment,
        equipmentId: "cactus",
        skin: "cactus",
      };

      it("keeps the parts as they are, also a part that the data does not have", () => {
        [
          { bottom: 0, middle: 0, top: 0 },
          { bottom: 15, middle: 23, top: 23 },
          { bottom: 16, middle: 24, top: 9000 },
        ].forEach((parts) => {
          const cell = { ...cactus, parts };
          const read = readFarmData(farmWithEquipment(cell));

          expect(read?.badItems).toEqual([]);
          expect(read?.data.equipment).toEqual({ 3: { 7: [cell] } });
        });
      });

      it("drops parts that are not 3 whole numbers from 0, and keeps the cell", () => {
        [
          { bottom: -1, middle: 0, top: 0 },
          { bottom: 0, middle: 1.5, top: 0 },
          { bottom: 0, middle: 0, top: "3" },
          { bottom: 0, middle: 0 },
          [0, 0, 0],
          7,
          null,
        ].forEach((parts) => {
          const read = readFarmData(farmWithEquipment({ ...cactus, parts }));

          expect(read?.badItems).toEqual([]);
          expect(read?.data.equipment).toEqual({ 3: { 7: [cactus] } });
        });
      });

      it("drops the parts of a thing that is not a plant, and keeps the cell", () => {
        const read = readFarmData(
          farmWithEquipment({
            ...validEquipment,
            parts: { bottom: 0, middle: 0, top: 0 },
          }),
        );

        expect(read?.badItems).toEqual([]);
        expect(read?.data.equipment).toEqual({ 3: { 7: [validEquipment] } });
      });

      it("does not keep a variant on a cactus, and keeps its parts", () => {
        const parts = { bottom: 2, middle: 5, top: 7 };
        const read = readFarmData(
          farmWithEquipment({ ...cactus, parts, variant: 3 }),
        );

        expect(read?.badItems).toEqual([]);
        expect(read?.data.equipment).toEqual({
          3: { 7: [{ ...cactus, parts }] },
        });
      });
    });

    it("reads a torch with a field that it does not know, and keeps the torch", () => {
      const torch = {
        ...validEquipment,
        equipmentId: "plain_torch",
        glow: true,
        skin: "plain_torch",
      };
      const read = readFarmData(farmWithEquipment(torch));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment).toEqual({ 3: { 7: [torch] } });
    });

    // The Oak Bench has 4 looks, and the Oak Table does not turn.
    describe("turns", () => {
      const bench = {
        ...validEquipment,
        equipmentId: "oak_bench",
        skin: "oak_bench",
      };

      it("keeps a turn of a look after the front", () => {
        [1, 2, 3].forEach((turn) => {
          const cell = { ...bench, turn };
          const read = readFarmData(farmWithEquipment(cell));

          expect(read?.badItems).toEqual([]);
          expect(read?.data.equipment).toEqual({ 3: { 7: [cell] } });
        });
      });

      it("drops a turn that the skin does not have, and keeps the cell at its front", () => {
        const theories = [
          { ...bench, turn: 0 },
          { ...bench, turn: 4 },
          { ...bench, turn: -1 },
          { ...bench, turn: 1.5 },
          { ...bench, turn: "1" },
          { ...bench, turn: null },
          { ...bench, turn: true },
        ];

        theories.forEach((theory) => {
          const read = readFarmData(farmWithEquipment(theory));

          expect(read?.badItems).toEqual([]);
          expect(read?.data.equipment).toEqual({ 3: { 7: [bench] } });
          expect(read?.data.equipment[3][7][0]).not.toHaveProperty("turn");
        });

        const table = {
          ...validEquipment,
          equipmentId: "oak_table",
          skin: "oak_table",
        };

        expect(
          readFarmData(farmWithEquipment({ ...table, turn: 1 }))?.data
            .equipment,
        ).toEqual({ 3: { 7: [table] } });
      });

      it("reads a piece of a plan from before the turns at its front, as it is", () => {
        const read = readFarmData(farmWithEquipment(bench));

        expect(read?.badItems).toEqual([]);
        expect(read?.data.equipment[3][7][0]).toEqual(bench);
        expect(read?.data.equipment[3][7][0]).not.toHaveProperty("turn");
      });
    });
  });

  describe("the slot of a held thing", () => {
    it("keeps the slot of a thing in a table, saves it, and reads it back", () => {
      const wine = heldAt37("wine") as IInstalledEquipment;
      const read = readFarmData(farmWithHeld(wine));
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [tableAt37, wine] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment).toEqual({ 3: { 7: [tableAt37, wine] } });
      expect(saved).toEqual(farmWithHeld(wine));
    });

    it("drops a slot that the plan does not know, and keeps the thing on the ground", () => {
      const held = heldAt37("oak_chair", { slot: "top" });
      const { slot: _slot, ...onGround } = held;
      const read = readFarmData(farmWithHeld(held));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment[3][7][1]).toStrictEqual(onGround);
    });

    it.each([
      ["a big craftable", heldAt37("keg")],
      [
        "a piece that is 1 by 2 in its turn",
        heldAt37("coffee_table", { turn: 1 }),
      ],
    ])("keeps the slot of %s, which a sign takes", (_, held) => {
      const read = readFarmData(farmWithHeld(held));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment[3][7][1]).toStrictEqual(held);
    });

    it("does not read a held-only object with no slot, which cannot go on the ground", () => {
      const { slot: _slot, ...wine } = heldAt37("wine");

      expect(readFarmData(farmWithHeld(wine))?.badItems).toEqual([
        { path: "equipment[3][7][1]", value: wine },
      ]);
    });

    describe("a ring, a tool and a weapon in a sign", () => {
      const signAt37 = { ...tableAt37, equipmentId: "sign", skin: "wood_sign" };

      it.each(["small_glow_ring", "watering_can", "iron_dirk"])(
        "keeps %s in its sign, saves it, and reads it back",
        (equipmentId) => {
          const cells = [signAt37, heldAt37(equipmentId)];
          const read = readFarmData(farmWith(...cells));

          if (read === undefined) {
            throw new Error("The farm file is not valid");
          }

          const saved: unknown = JSON.parse(toSavedFarmData(read.data));

          expect(read.badItems).toEqual([]);
          expect(read.data.equipment).toEqual({ 3: { 7: cells } });
          expect(saved).toEqual(farmWith(...cells));
          expect(readFarmData(saved)?.data.equipment).toEqual({
            3: { 7: cells },
          });
        },
      );

      it("does not read a ring with no slot, which cannot go on the ground", () => {
        const { slot: _slot, ...ring } = heldAt37("small_glow_ring");

        expect(readFarmData(farmWith(signAt37, ring))?.badItems).toEqual([
          { path: "equipment[3][7][1]", value: ring },
        ]);
      });
    });
  });

  describe("a tapper on a tree", () => {
    const oakAt37 = {
      datePlanted: 0,
      treeId: "oak_tree",
      type: "tree",
      x: 7,
      y: 3,
    };
    const tapperAt37 = heldAt37("heavy_tapper", { slot: "tapper" });
    const farmWithTapper = (tapper: unknown) =>
      farmFile({
        crops: { 3: { 7: [oakAt37] } },
        equipment: { 3: { 7: [tapper] } },
      });

    it("keeps the tapper slot of a tapper, and reads it back", () => {
      const read = readFarmData(farmWithTapper(tapperAt37));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.crops).toEqual({ 3: { 7: [oakAt37] } });
      expect(read?.data.equipment).toEqual({ 3: { 7: [tapperAt37] } });
    });

    const { slot: _slot, ...tapperWithNoSlot } = tapperAt37;

    it.each([
      ["a tapper with no slot", tapperWithNoSlot],
      ["a tapper in the hat slot", { ...tapperAt37, slot: "hat" }],
    ])("does not read %s, which cannot go on the ground", (_, cell) => {
      expect(readFarmData(farmWithTapper(cell))?.badItems).toEqual([
        { path: "equipment[3][7][0]", value: cell },
      ]);
    });

    it("drops the tapper slot of a thing that is not a tapper, and keeps a keg on the ground", () => {
      const keg = heldAt37("keg", { slot: "tapper" });
      const { slot: _kegSlot, ...onGround } = keg;

      expect(
        readFarmData(farmWithTapper(keg))?.data.equipment[3][7][0],
      ).toStrictEqual(onGround);
    });
  });

  describe("grass", () => {
    const grassAt37 = {
      dateInstalled: 2,
      equipmentId: "grass_starter",
      skin: "grass_starter",
      type: "equipment",
      x: 7,
      y: 3,
    };

    it("reads a grass cell on the ground, and saves it as it is", () => {
      const read = readFarmData(farmWithEquipment(grassAt37));

      if (read === undefined) {
        throw new Error("The farm file is not valid");
      }

      const saved: unknown = JSON.parse(toSavedFarmData(read.data));

      expect(read.badItems).toEqual([]);
      expect(read.data.equipment).toEqual({ 3: { 7: [grassAt37] } });
      expect(readFarmData(saved)?.data.equipment).toEqual({
        3: { 7: [grassAt37] },
      });
    });

    it("drops a variant, a turn, plant parts and text from a grass cell, as from a floor that has none", () => {
      expect(
        firstCellOf({
          ...grassAt37,
          parts: { bottom: 0, middle: 0, top: 0 },
          text: "Lawn",
          turn: 1,
          variant: 3,
        }),
      ).toStrictEqual(grassAt37);
    });

    it("still reads a starter on a table, a sign and an Item Pedestal of an old plan", () => {
      const held = heldAt37("blue_grass_starter");
      const holders = [
        tableAt37,
        { ...tableAt37, equipmentId: "sign", skin: "wood_sign" },
        { ...tableAt37, equipmentId: "item_pedestal", skin: "item_pedestal" },
      ];

      holders.forEach((holder) => {
        const read = readFarmData(farmWith(holder, held));

        expect(read?.badItems).toEqual([]);
        expect(read?.data.equipment[3][7]).toEqual([holder, held]);
      });
    });
  });

  describe("a hat in a holder", () => {
    const rarecrowAt37: IInstalledEquipment = {
      ...tableAt37,
      equipmentId: "scarecrow",
      skin: "rarecrow_126",
    };
    const hatAt37 = (more = {}) =>
      heldAt37("cowboy_hat", { slot: "hat", ...more });
    const farmWithHat = (hat: unknown) =>
      farmFile({ equipment: { 3: { 7: [rarecrowAt37, hat] } } });

    it("keeps the hat slot of a hat on Rarecrow #126, saves it, and reads it back", () => {
      const hat = hatAt37() as IInstalledEquipment;
      const read = readFarmData(farmWithHat(hat));
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [rarecrowAt37, hat] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment).toEqual({ 3: { 7: [rarecrowAt37, hat] } });
      expect(saved).toEqual(farmWithHat(hat));
    });

    it("keeps the held slot of a hat, which a sign takes", () => {
      const hat = heldAt37("cowboy_hat");
      const read = readFarmData(farmWithHeld(hat));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment[3][7][1]).toStrictEqual(hat);
    });

    it("drops a turn of a hat, which has no turns, and keeps the hat", () => {
      expect(
        readFarmData(farmWithHat(hatAt37({ turn: 1 })))?.data
          .equipment[3][7][1],
      ).toStrictEqual(hatAt37());
    });

    it("drops the hat slot of a thing that is not a hat, and keeps a sprinkler on the ground", () => {
      const sprinkler = heldAt37("sprinkler", { slot: "hat" });
      const { slot: _slot, ...onGround } = sprinkler;
      const read = readFarmData(farmWithHat(sprinkler));

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment[3][7][1]).toStrictEqual(onGround);
    });

    const { slot: _slot, ...hatWithNoSlot } = hatAt37();

    it.each([
      ["a hat with no slot", hatWithNoSlot],
      ["a held-only object in the hat slot", heldAt37("wine", { slot: "hat" })],
    ])("does not read %s, which cannot go on the ground", (_, cell) => {
      expect(readFarmData(farmWithHat(cell))?.badItems).toEqual([
        { path: "equipment[3][7][1]", value: cell },
      ]);
    });
  });

  describe("an outfit on a mannequin", () => {
    const mannequinAt37 = {
      ...tableAt37,
      equipmentId: "mannequin_f",
      skin: "mannequin_f",
      turn: 1,
    };
    const outfit = [
      heldAt37("cowboy_hat", { slot: "hat" }),
      heldAt37("shirt", { skin: "shirt_1182", slot: "shirt" }),
      heldAt37("baggy_pants", { slot: "pants" }),
      heldAt37("work_boots", { slot: "boots" }),
    ];

    it("keeps the hat, the shirt, the pants and the boots in their slots, saves them, and reads them back", () => {
      const cells = [mannequinAt37, ...outfit];
      const read = readFarmData(farmWith(...cells));

      if (read === undefined) {
        throw new Error("The farm file is not valid");
      }

      const saved: unknown = JSON.parse(toSavedFarmData(read.data));

      expect(read.badItems).toEqual([]);
      expect(read.data.equipment).toEqual({ 3: { 7: cells } });
      expect(saved).toEqual(farmWith(...cells));
      expect(readFarmData(saved)?.data.equipment).toEqual({ 3: { 7: cells } });
    });

    it.each([
      ["a shirt", heldAt37("shirt", { skin: "shirt_1001" })],
      ["pants", heldAt37("baggy_pants")],
      ["boots", heldAt37("work_boots")],
    ])("keeps %s in a sign in its held slot", (_, held) => {
      const cells = [
        { ...tableAt37, equipmentId: "sign", skin: "wood_sign" },
        held,
      ];

      expect(readFarmData(farmWith(...cells))?.data.equipment).toEqual({
        3: { 7: cells },
      });
    });

    const { slot: _slot, ...shirtWithNoSlot } = outfit[1];

    it.each([
      [
        "a shirt in the pants slot",
        heldAt37("shirt", { skin: "shirt_1001", slot: "pants" }),
      ],
      ["boots in the hat slot", heldAt37("work_boots", { slot: "hat" })],
      ["a shirt with no slot", shirtWithNoSlot],
    ])("does not read %s, which cannot go on the ground", (_, cell) => {
      expect(readFarmData(farmWith(mannequinAt37, cell))?.badItems).toEqual([
        { path: "equipment[3][7][1]", value: cell },
      ]);
    });
  });

  describe("things on a sprinkler and a fence", () => {
    const sprinklerAt37 = {
      ...tableAt37,
      equipmentId: "sprinkler",
      skin: "sprinkler",
    };
    const fenceAt37 = {
      ...tableAt37,
      equipmentId: "fence",
      skin: "iron_fence",
    };
    const torchAt37 = heldAt37("torch", { slot: "torch" });

    it.each([
      [
        "a part and a torch on a sprinkler",
        [sprinklerAt37, heldAt37("enricher"), torchAt37],
      ],
      ["a torch on a fence", [fenceAt37, torchAt37]],
    ])("keeps the slots of %s, saves them, and reads them back", (_, cells) => {
      const equipment = { 3: { 7: cells as IInstalledEquipment[] } };
      const read = readFarmData(farmWith(...cells));
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment,
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(read?.badItems).toEqual([]);
      expect(read?.data.equipment).toEqual(equipment);
      expect(saved).toEqual(farmWith(...cells));
    });

    it("drops the torch slot of a thing that is not the torch, and keeps a keg on the ground", () => {
      const keg = heldAt37("keg", { slot: "torch" });
      const { slot: _slot, ...onGround } = keg;

      expect(
        readFarmData(farmWith(fenceAt37, keg))?.data.equipment[3][7][1],
      ).toStrictEqual(onGround);
    });

    it("does not read a part in the torch slot, which cannot go on the ground", () => {
      const nozzle = heldAt37("pressure_nozzle", { slot: "torch" });

      expect(readFarmData(farmWith(sprinklerAt37, nozzle))?.badItems).toEqual([
        { path: "equipment[3][7][1]", value: nozzle },
      ]);
    });
  });

  describe("the text of a Text Sign", () => {
    it("keeps the text of a Text Sign, saves it, and reads it back", () => {
      const sign: IInstalledEquipment = {
        dateInstalled: 2,
        equipmentId: "sign",
        skin: "text_sign",
        text: "Parsnips -> 2",
        type: "equipment",
        x: 7,
        y: 3,
      };
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [sign] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(readFarmData(farmWithEquipment(sign))?.badItems).toEqual([]);
      expect(firstCellOf(sign)).toStrictEqual(sign);
      expect(saved).toEqual(farmWithEquipment(sign));
    });

    it.each([
      ["spaces at its ends", "  Parsnips  ", "Parsnips"],
      ["more than the 60 letters of the game", "a".repeat(70), "a".repeat(60)],
    ])("cleans text with %s, as the game keeps it", (_, text, kept) => {
      expect(firstCellOf(textSignAt37({ text }))).toStrictEqual(
        textSignAt37({ text: kept }),
      );
    });

    it.each([
      ["empty text", textSignAt37({ text: "   " })],
      ["text that is not a string", textSignAt37({ text: 5 })],
      [
        "the text of a Wood Sign",
        textSignAt37({ skin: "wood_sign", text: "Hi" }),
      ],
      [
        "the text of a held Text Sign",
        textSignAt37({ slot: "held", text: "Hi" }),
      ],
    ])("drops %s, and keeps the sign", (_, sign) => {
      const { text: _text, ...withoutText } = sign;

      expect(firstCellOf(sign)).toStrictEqual(withoutText);
    });
  });

  describe("toSavedFarmData", () => {
    it("saves the farm type, the pet bowl paints and the items with version 8, and reads them back", () => {
      const farm = farmWithEquipment(validEquipment);
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [validEquipment] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        } as Parameters<typeof toSavedFarmData>[0]),
      );

      expect(saved).toEqual(farm);
      expect(isGoodFarm(saved)).toBe(true);
    });

    it("saves a tree with the crops with version 8, and reads it back", () => {
      const apple: IPlantedTree = {
        datePlanted: 2,
        treeId: "apple",
        type: "tree",
        x: 5,
        y: 3,
      };
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: { 3: { 5: [apple] } },
          date: 0,
          equipment: {},
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(saved).toEqual(farmWithCrop(apple));
      expect(readFarmData(saved)?.data.crops).toEqual({ 3: { 5: [apple] } });
    });

    it("saves the house upgrades and the greenhouse repair with version 8, and reads them back", () => {
      const houseUpgrades = [{ datePlaced: 3, level: 1 }];
      const greenhouseRepair = { datePlaced: 20 };
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: {},
          farm: "beach",
          greenhouseRepair,
          houseUpgrades,
          petBowlPaints,
        }),
      );

      expect(saved).toEqual(farmFile({ greenhouseRepair, houseUpgrades }));
      expect(readFarmData(saved)?.data).toMatchObject({
        greenhouseRepair,
        houseUpgrades,
      });
    });

    it("saves the buildings with their skins and paints with version 8, and reads them back", () => {
      const buildings: IPlannedBuilding[] = [
        { buildingId: "barn", dateDestroyed: 30, datePlaced: 3, x: 10, y: 12 },
        { buildingId: "silo", datePlaced: 5, x: 18, y: 12 },
        {
          buildingId: "cabin",
          datePlaced: 5,
          paints: [{ datePainted: 8, skin: "trailer_cabin" }],
          skin: "beach_cabin",
          x: 30,
          y: 12,
        },
      ];
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings,
          crops: {},
          date: 0,
          equipment: {},
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(saved).toEqual(farmFile({ buildings }));
      expect(readFarmData(saved)?.data.buildings).toEqual(buildings);
    });

    it("saves a piece of furniture as an item, with its item ID, its top-left tile and its start day, with version 8, and reads it back", () => {
      const table: IInstalledEquipment = {
        dateInstalled: 4,
        equipmentId: "modern_dining_table",
        skin: "modern_dining_table",
        type: "equipment",
        x: 7,
        y: 3,
      };
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [table] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      );

      expect(saved).toEqual(farmWithEquipment(table));
      expect(readFarmData(saved)?.badItems).toEqual([]);
      expect(readFarmData(saved)?.data.equipment).toEqual({
        3: { 7: [table] },
      });
    });

    it("saves the turn of a piece put down in a turn, and no turn for a piece put down at its front, and reads them back", () => {
      const chairInHand: ISelectedItem = {
        id: "oak_chair",
        skin: "oak_chair",
        type: "equipment",
      };
      const [front] = equipmentForRegion(
        { ...chairInHand, turn: 0 },
        { x1: 7, x2: 7, y1: 3, y2: 3 },
        4,
      );
      const [back] = equipmentForRegion(
        { ...chairInHand, turn: 2 },
        { x1: 8, x2: 8, y1: 3, y2: 3 },
        4,
      );
      const saved = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 7: [front], 8: [back] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      ) as { equipment: IFarmEquipment };

      expect(saved.equipment[3][7][0]).not.toHaveProperty("turn");
      expect(saved.equipment[3][8][0]).toHaveProperty("turn", 2);
      expect(readFarmData(saved)?.badItems).toEqual([]);
      expect(readFarmData(saved)?.data.equipment).toEqual({
        3: { 7: [front], 8: [back] },
      });
    });

    it("saves the parts of a cactus as they are, with no variant, and reads them back", () => {
      const picks = { bottom: 15, middle: 2, top: 9000 };
      const [cactus] = equipmentForRegion(
        { id: "cactus", type: "equipment" },
        { x1: 6, x2: 6, y1: 3, y2: 3 },
        4,
        (_x, _y, slot) => (slot === "variant" ? 0 : picks[slot]),
      );
      const saved = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: { 3: { 6: [cactus] } },
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      ) as { equipment: IFarmEquipment };

      expect(saved.equipment[3][6][0]).toHaveProperty("parts", picks);
      expect(saved.equipment[3][6][0]).not.toHaveProperty("variant");
      expect(readFarmData(saved)?.badItems).toEqual([]);
      expect(readFarmData(saved)?.data.equipment).toEqual({
        3: { 6: [cactus] },
      });
    });

    it("saves the variant of each Stepping Stone as it is, with no parts, and reads it back", () => {
      const [first, last] = equipmentForRegion(
        { id: "flooring", skin: "stepping_stone_path", type: "equipment" },
        { x1: 6, x2: 7, y1: 3, y2: 3 },
        4,
        (x, _y, slot) => (slot === "variant" ? x + 8 : 0),
      ).toSorted((a, b) => a.x - b.x);
      const equipment = { 3: { 6: [first], 7: [last] } };
      const saved = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment,
          farm: "beach",
          houseUpgrades: [],
          petBowlPaints,
        }),
      ) as { equipment: IFarmEquipment };

      expect(saved.equipment[3][6][0]).toHaveProperty("variant", 14);
      expect(saved.equipment[3][7][0]).toHaveProperty("variant", 15);
      expect(saved.equipment[3][6][0]).not.toHaveProperty("parts");
      expect(readFarmData(saved)?.badItems).toEqual([]);
      expect(readFarmData(saved)?.data.equipment).toEqual(equipment);
    });

    it("does not save the plan ID or the plan name", () => {
      const saved: unknown = JSON.parse(
        toSavedFarmData({
          buildings: [],
          crops: {},
          date: 0,
          equipment: {},
          farm: "standard",
          houseUpgrades: [],
          id: "abc",
          name: "My farm",
          petBowlPaints: [],
        } as Parameters<typeof toSavedFarmData>[0]),
      );

      expect(saved).not.toHaveProperty("id");
      expect(saved).not.toHaveProperty("name");
    });
  });
});
