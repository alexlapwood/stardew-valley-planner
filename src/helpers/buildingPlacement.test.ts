import { makeTestFarmMapFile, testFarmMap } from "../__mocks__/testFarmMap";
import { checkBuildingToPlace } from "./buildingPlacement";
import { decodeFarmMap } from "./farmMap";
import { getShownDays } from "./shownDays";

function building(
  buildingId: string,
  x: number,
  y: number,
  overrides: Partial<IPlannedBuilding> = {},
): IPlannedBuilding {
  return { buildingId, datePlaced: 10, x, y, ...overrides };
}

function equipment(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
  overrides: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled: 0,
    equipmentId,
    skin,
    type: "equipment",
    x,
    y,
    ...overrides,
  };
}

const woodFloor = (
  x: number,
  y: number,
  overrides: Partial<IInstalledEquipment> = {},
) => equipment("flooring", "wood_floor", x, y, overrides);

function parsnip(
  x: number,
  y: number,
  overrides: Partial<IPlantedCrop> = {},
): IPlantedCrop {
  return {
    cropId: "parsnip",
    datePlanted: 10,
    type: "crop",
    x,
    y,
    ...overrides,
  };
}

const greenBean = (x: number, y: number) =>
  parsnip(x, y, { cropId: "green_bean" });

// N: tillable + blocked + floorable (a NoFurniture tile), g: blocked,
// k: blocked + water
function mapWithTile({ x, y }: IFarmTile, flags: string) {
  const file = makeTestFarmMapFile();
  const row = file.farm.rules.planes[0][y];
  file.farm.rules.planes[0][y] = row.slice(0, x) + flags + row.slice(x + 1);

  return decodeFarmMap("tile", file);
}

function byTile<T extends IFarmTile>(farmItems: readonly T[]) {
  const byRow: IFarmItems<T[]> = {};

  farmItems.forEach((farmItem) => {
    byRow[farmItem.y] = {
      ...byRow[farmItem.y],
      [farmItem.x]: [...(byRow[farmItem.y]?.[farmItem.x] ?? []), farmItem],
    };
  });

  return byRow;
}

interface IPlanThings {
  buildings?: IPlannedBuilding[];
  crops?: TPlantedItem[];
  equipment?: IInstalledEquipment[];
}

function check(
  plannedBuilding: IPlannedBuilding,
  { buildings = [], crops = [], equipment: installed = [] }: IPlanThings = {},
  farmMap = testFarmMap,
) {
  return checkBuildingToPlace(
    plannedBuilding,
    {
      currentBuildings: buildings,
      currentCrops: byTile(crops),
      currentEquipment: byTile(installed),
    },
    farmMap,
  );
}

// A barn at 10, 30 has its footprint at x 10-16 and y 30-33, and the tile
// below its door at 11, 34.
const barn = building("barn", 10, 30);
const barnDoorTile = { x: 11, y: 34 };

describe("checkBuildingToPlace", () => {
  it("fits a barn on open ground, with all of its footprint free", () => {
    const result = check(barn);

    expect(result.fits).toBe(true);
    expect(result.blockedTiles).toEqual([]);
    expect(result.freeTiles).toHaveLength(7 * 4);
  });

  it("blocks the tiles on a fixed building", () => {
    const result = check(building("barn", 54, 9));

    expect(result.fits).toBe(false);
    expect(result.blockedTiles).toEqual([
      { x: 59, y: 12 },
      { x: 60, y: 12 },
    ]);
  });

  it("blocks the tiles off the map", () => {
    const result = check(building("silo", 78, 0));

    expect(result.blockedTiles).toEqual([
      { x: 80, y: 0 },
      { x: 80, y: 1 },
      { x: 80, y: 2 },
    ]);
  });

  it.each<[string, TPlantedItem]>([
    [
      "a crop that grows there on the order day",
      parsnip(12, 31, { datePlanted: 8 }),
    ],
    ["a crop that is planted on the order day", parsnip(12, 31)],
    [
      "a sapling",
      { datePlanted: 2, treeId: "apple", type: "tree", x: 12, y: 31 },
    ],
  ])("blocks a footprint tile with %s (🚫)", (_, crop) => {
    const result = check(barn, { crops: [crop] });

    expect(result.fits).toBe(false);
    expect(result.blockedTiles).toEqual([{ x: 12, y: 31 }]);
  });

  it.each<[string, IPlanThings]>([
    ["a crop", { crops: [parsnip(12, 31, { datePlanted: 20 })] }],
    [
      "a tree",
      {
        crops: [
          { datePlanted: 20, treeId: "tea_bush", type: "tree", x: 12, y: 31 },
        ],
      },
    ],
    [
      "an item",
      {
        equipment: [equipment("chest", "chest", 16, 33, { dateInstalled: 20 })],
      },
    ],
    [
      "a building",
      { buildings: [building("silo", 16, 28, { datePlaced: 20 })] },
    ],
  ])(
    "goes down on %s that starts on a later day, which ends the building on that day (⏳)",
    (_, things) => {
      const early = { ...barn, datePlaced: 5 };
      const plan = {
        currentBuildings: [...(things.buildings ?? []), early],
        currentCrops: byTile(things.crops ?? []),
        currentEquipment: byTile(things.equipment ?? []),
        farmMap: testFarmMap,
      };

      expect(check(early, things).fits).toBe(true);
      expect(getShownDays(plan, early)).toEqual({ firstDay: 5, lastDay: 19 });
    },
  );

  it("does not block a tile with a crop that is gone before the order day", () => {
    expect(
      check(barn, { crops: [parsnip(12, 31, { datePlanted: 0 })] }).fits,
    ).toBe(true);
  });

  it("does not block a tile with a crop that is destroyed on the day it is planted", () => {
    expect(
      check(barn, {
        crops: [parsnip(12, 31, { dateDestroyed: 20, datePlanted: 20 })],
      }).fits,
    ).toBe(true);
  });

  it.each([
    ["a scarecrow", equipment("scarecrow", "scarecrow", 16, 33)],
    ["a fence", equipment("fence", "wood_fence", 16, 33)],
    [
      "a chest put down on the order day",
      equipment("chest", "chest", 16, 33, { dateInstalled: 10 }),
    ],
  ])("blocks a footprint tile with %s (🚫)", (_, installed) => {
    expect(check(barn, { equipment: [installed] }).blockedTiles).toEqual([
      { x: 16, y: 33 },
    ]);
  });

  it("does not block a tile with a thing that is gone on the order day", () => {
    expect(
      check(barn, {
        equipment: [
          equipment("scarecrow", "scarecrow", 16, 33, { dateDestroyed: 10 }),
        ],
      }).fits,
    ).toBe(true);
  });

  it("keeps the floors under a barn", () => {
    const floors = [
      woodFloor(10, 30),
      woodFloor(16, 33, { dateInstalled: 50 }),
    ];
    const plan = {
      currentBuildings: [barn],
      currentCrops: {},
      currentEquipment: byTile(floors),
      farmMap: testFarmMap,
    };

    expect(check(barn, { equipment: floors }).fits).toBe(true);
    expect(floors.map((floor) => getShownDays(plan, floor).lastDay)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("goes down on an item on the open corner of a Cabin, which shares that tile in the game, and keeps it (🧱)", () => {
    const cabin = building("cabin", 10, 30);
    const chest = equipment("chest", "chest", 10, 32);
    const plan = {
      currentBuildings: [cabin],
      currentCrops: {},
      currentEquipment: byTile([chest]),
      farmMap: testFarmMap,
    };

    expect(check(cabin, { equipment: [chest] }).fits).toBe(true);
    expect([
      getShownDays(plan, cabin).lastDay,
      getShownDays(plan, chest).lastDay,
    ]).toEqual([undefined, undefined]);
    expect(
      check(cabin, { equipment: [equipment("chest", "chest", 11, 32)] })
        .blockedTiles,
    ).toEqual([{ x: 11, y: 32 }]);
  });

  describe("the Well, whose tile rules take the floors away", () => {
    const well = building("well", 10, 30);

    it("goes down on the floors that are there on the order day, which end on that day", () => {
      const floors = [
        woodFloor(11, 31),
        woodFloor(12, 32, { dateInstalled: 10 }),
      ];
      const plan = {
        currentBuildings: [well],
        currentCrops: {},
        currentEquipment: byTile(floors),
        farmMap: testFarmMap,
      };

      expect(check(well, { equipment: floors }).fits).toBe(true);
      expect(floors.map((floor) => getShownDays(plan, floor))).toEqual([
        { firstDay: 0, lastDay: 9 },
        { firstDay: 10, lastDay: 9 },
      ]);
    });

    it("goes down on a floor that is put down on a later day, which ends the Well on that day (⏳)", () => {
      const floor = woodFloor(11, 31, { dateInstalled: 20 });
      const plan = {
        currentBuildings: [well],
        currentCrops: {},
        currentEquipment: byTile([floor]),
        farmMap: testFarmMap,
      };

      expect(check(well, { equipment: [floor] }).fits).toBe(true);
      expect(getShownDays(plan, well)).toEqual({ firstDay: 10, lastDay: 19 });
      expect(getShownDays(plan, floor).lastDay).toBeUndefined();
    });

    it("goes down where a floor is gone by the order day", () => {
      const result = check(well, {
        equipment: [woodFloor(11, 31, { dateDestroyed: 10 })],
      });

      expect(result.fits).toBe(true);
    });

    it("still blocks a tile with an item on a floor", () => {
      expect(
        check(well, {
          equipment: [
            woodFloor(11, 31),
            equipment("scarecrow", "scarecrow", 11, 31),
          ],
        }).blockedTiles,
      ).toEqual([{ x: 11, y: 31 }]);
    });
  });

  it.each([
    ["from an earlier day", building("silo", 16, 28, { datePlaced: 2 })],
    ["from the order day", building("silo", 16, 28)],
  ])(
    "blocks the tiles of another building that is there %s (🚫)",
    (_, silo) => {
      expect(check(barn, { buildings: [silo] }).blockedTiles).toEqual([
        { x: 16, y: 30 },
      ]);
    },
  );

  it("checks the tile rules only on the days that the building shows, so a later building does not block it (⏳)", () => {
    const silo = building("silo", 16, 28, { datePlaced: 50 });

    expect(check(barn, { buildings: [silo] }).fits).toBe(true);
    expect(
      getShownDays(
        {
          currentBuildings: [barn, silo],
          currentCrops: {},
          currentEquipment: {},
          farmMap: testFarmMap,
        },
        barn,
      ).lastDay,
    ).toBe(49);
  });

  it("does not block the tiles of a building that is demolished by the order day", () => {
    const silo = building("silo", 16, 28, {
      dateDestroyed: 10,
      datePlaced: 2,
    });

    expect(check(barn, { buildings: [silo] }).fits).toBe(true);
  });

  it("does not block a building with itself, so a building in the plan still fits", () => {
    expect(check(barn, { buildings: [barn] }).fits).toBe(true);
  });

  it("ends the check on the day that the building is demolished", () => {
    const demolished = { ...barn, dateDestroyed: 20 };

    expect(
      check(demolished, { crops: [parsnip(12, 31, { datePlanted: 20 })] }).fits,
    ).toBe(true);
  });

  describe("the tile below the door", () => {
    it.each([
      [
        "a crop on a trellis",
        { crops: [greenBean(barnDoorTile.x, barnDoorTile.y)] },
      ],
      [
        "a fruit tree",
        {
          crops: [
            {
              datePlanted: 2,
              treeId: "apple",
              type: "tree",
              x: barnDoorTile.x,
              y: barnDoorTile.y,
            } satisfies IPlantedTree,
          ],
        },
      ],
      [
        "a scarecrow put down on the order day",
        {
          equipment: [
            equipment(
              "scarecrow",
              "scarecrow",
              barnDoorTile.x,
              barnDoorTile.y,
              { dateInstalled: 10 },
            ),
          ],
        },
      ],
      [
        "another building",
        {
          buildings: [building("shipping_bin", barnDoorTile.x, barnDoorTile.y)],
        },
      ],
      [
        "a solid tile of a Pet Bowl",
        {
          buildings: [building("pet_bowl", barnDoorTile.x - 1, barnDoorTile.y)],
        },
      ],
    ])("blocks a barn when %s is on it", (_, things: IPlanThings) => {
      const result = check(barn, things);

      expect(result.fits).toBe(false);
      expect(result.blockedTiles).toEqual([barnDoorTile]);
      expect(result.freeTiles).toHaveLength(7 * 4);
    });

    it.each([
      ["a floor", { equipment: [woodFloor(barnDoorTile.x, barnDoorTile.y)] }],
      [
        "a Torch",
        {
          equipment: [
            equipment("torch", "torch", barnDoorTile.x, barnDoorTile.y),
          ],
        },
      ],
      [
        "a Spirit Torch",
        {
          equipment: [
            equipment(
              "spirit_torch",
              "spirit_torch",
              barnDoorTile.x,
              barnDoorTile.y,
            ),
          ],
        },
      ],
      ["a crop", { crops: [parsnip(barnDoorTile.x, barnDoorTile.y)] }],
      [
        "the open tile of a Pet Bowl",
        {
          buildings: [building("pet_bowl", barnDoorTile.x, barnDoorTile.y)],
        },
      ],
      [
        "a gate, which the player opens",
        {
          equipment: [
            equipment("fence", "gate", barnDoorTile.x, barnDoorTile.y),
          ],
        },
      ],
    ])(
      "lets a barn have %s on it, which the player can walk over",
      (_, things: IPlanThings) => {
        expect(check(barn, things).fits).toBe(true);
      },
    );

    it.each<[string, IPlanThings]>([
      [
        "a scarecrow",
        {
          equipment: [
            equipment(
              "scarecrow",
              "scarecrow",
              barnDoorTile.x,
              barnDoorTile.y,
              {
                dateInstalled: 60,
              },
            ),
          ],
        },
      ],
      [
        "a crop on a trellis",
        {
          crops: [
            { ...greenBean(barnDoorTile.x, barnDoorTile.y), datePlanted: 12 },
          ],
        },
      ],
      [
        "a building",
        {
          buildings: [
            building("shipping_bin", barnDoorTile.x, barnDoorTile.y, {
              datePlaced: 11,
            }),
          ],
        },
      ],
    ])(
      "lets a barn have %s on it from a later day, because the game checks the tile only on the order day (U5)",
      (_, things) => {
        const plan = {
          currentBuildings: [...(things.buildings ?? []), barn],
          currentCrops: byTile(things.crops ?? []),
          currentEquipment: byTile(things.equipment ?? []),
          farmMap: testFarmMap,
        };

        expect(check(barn, things).fits).toBe(true);
        expect(getShownDays(plan, barn).lastDay).toBeUndefined();
      },
    );

    it("lets a building go down on it before the order day of the barn, which ends that building on its order day (L1)", () => {
      const bin = building("shipping_bin", barnDoorTile.x, barnDoorTile.y, {
        datePlaced: 5,
      });

      expect(check(bin, { buildings: [barn] }).fits).toBe(true);
      expect(
        getShownDays(
          {
            currentBuildings: [barn, bin],
            currentCrops: {},
            currentEquipment: {},
            farmMap: testFarmMap,
          },
          bin,
        ),
      ).toEqual({ firstDay: 5, lastDay: 9 });
    });

    it("does not let a building go down on it on the order day of the barn", () => {
      const result = check(
        building("shipping_bin", barnDoorTile.x, barnDoorTile.y),
        { buildings: [barn] },
      );

      expect(result.blockedTiles).toEqual([barnDoorTile]);
      expect(result.blocker).toEqual({ type: "door" });
    });

    it("lets a barn have a thing on it that the player cannot pass and that is gone on the order day", () => {
      expect(
        check(barn, {
          equipment: [
            equipment(
              "scarecrow",
              "scarecrow",
              barnDoorTile.x,
              barnDoorTile.y,
              {
                dateDestroyed: 10,
              },
            ),
          ],
        }).fits,
      ).toBe(true);
    });

    it("lets a barn have a NoFurniture tile there, which stops items but not the player", () => {
      expect(check(barn, {}, mapWithTile(barnDoorTile, "N")).fits).toBe(true);
    });

    it.each([
      ["a tile that the player cannot walk on", "g"],
      ["water", "k"],
    ])("blocks a barn when the tile is %s", (_, flags) => {
      expect(
        check(barn, {}, mapWithTile(barnDoorTile, flags)).blockedTiles,
      ).toEqual([barnDoorTile]);
    });

    it("blocks a barn when the tile is off the map", () => {
      expect(check(building("barn", 10, 61)).blockedTiles).toEqual([
        { x: 11, y: 65 },
      ]);
    });

    it("blocks a barn when the tile is a solid tile of a fixed building", () => {
      const { farmhouse } = testFarmMap.spots;

      expect(
        check(building("barn", farmhouse.x, farmhouse.y - 4)).blockedTiles,
      ).toEqual([{ x: farmhouse.x + 1, y: farmhouse.y }]);
    });

    it("is not checked for a building with no door", () => {
      expect(
        check(building("silo", 10, 30), {
          equipment: [equipment("scarecrow", "scarecrow", 11, 33)],
        }).fits,
      ).toBe(true);
    });

    it("is in the footprint of the Cabin, so the footprint check covers it", () => {
      const cabin = building("cabin", 10, 30);
      const result = check(cabin, { crops: [parsnip(12, 32)] });

      expect(result.blockedTiles).toEqual([{ x: 12, y: 32 }]);
      expect(result.freeTiles).toHaveLength(5 * 3 - 1);
      expect(
        check(cabin, {
          equipment: [equipment("scarecrow", "scarecrow", 12, 33)],
        }).fits,
      ).toBe(true);
    });
  });
});

const blockerOf = (...args: Parameters<typeof check>) => check(...args).blocker;

describe("the blocker of checkBuildingToPlace", () => {
  it("has no blocker when the building fits", () => {
    expect(blockerOf(barn)).toBeUndefined();
  });

  it.each<[string, IPlanThings]>([
    ["a crop", { crops: [parsnip(12, 31, { datePlanted: 8 })] }],
    [
      "a fruit tree",
      {
        crops: [
          { datePlanted: 2, treeId: "apple", type: "tree", x: 12, y: 31 },
        ],
      },
    ],
    [
      "a tea bush",
      {
        crops: [
          { datePlanted: 2, treeId: "tea_bush", type: "tree", x: 12, y: 31 },
        ],
      },
    ],
    ["an item", { equipment: [equipment("chest", "chest", 16, 33)] }],
  ])(
    "gives a thing for %s that is there on the order day, because only the things of that day are in the way (🚫)",
    (_, things) => {
      expect(blockerOf(barn, things)).toEqual({ type: "thing" });
    },
  );

  it("gives no thing that starts on a later day, because that thing ends the building (⏳)", () => {
    expect([
      blockerOf(barn, { crops: [parsnip(12, 31, { datePlanted: 20 })] }),
      blockerOf(building("well", 10, 30), {
        equipment: [woodFloor(11, 31, { dateInstalled: 20 })],
      }),
    ]).toEqual([undefined, undefined]);
  });

  it("gives a thing for an item on a floor under a Well", () => {
    expect(
      blockerOf(building("well", 10, 30), {
        equipment: [
          woodFloor(11, 31),
          equipment("scarecrow", "scarecrow", 11, 31),
        ],
      }),
    ).toEqual({ type: "thing" });
  });

  it("gives a building for a fixed building", () => {
    expect(blockerOf(building("barn", 54, 9))).toEqual({ type: "building" });
  });

  it("gives a building for a planned building that is there on the order day, also after its upgrade", () => {
    const silo = building("silo", 16, 28, { datePlaced: 2 });
    const coop = building("coop", 14, 31, {
      datePlaced: 0,
      upgrades: [{ buildingId: "big_coop", datePlaced: 3 }],
    });

    expect(blockerOf(barn, { buildings: [silo] })).toEqual({
      type: "building",
    });
    expect(blockerOf(barn, { buildings: [coop] })).toEqual({
      type: "building",
    });
  });

  it("names water and ground that does not take a building", () => {
    expect(blockerOf(barn, {}, mapWithTile({ x: 12, y: 31 }, "k"))).toEqual({
      type: "water",
    });
    expect(blockerOf(barn, {}, mapWithTile({ x: 12, y: 31 }, "g"))).toEqual({
      type: "ground",
    });
    expect(blockerOf(building("silo", 78, 0))).toEqual({ type: "ground" });
  });

  it("names the tile below the door after the footprint", () => {
    const doorBlocker = equipment(
      "scarecrow",
      "scarecrow",
      barnDoorTile.x,
      barnDoorTile.y,
    );

    expect(blockerOf(barn, { equipment: [doorBlocker] })).toEqual({
      type: "door",
    });
    expect(
      blockerOf(barn, {
        crops: [parsnip(12, 31)],
        equipment: [doorBlocker],
      }),
    ).toEqual({ type: "thing" });
  });
});

const tableAt = (x: number, y: number, dateInstalled = 0) =>
  equipment("oak_table", "oak_table", x, y, { dateInstalled });

describe("a building and a piece of furniture", () => {
  // The Oak Table is 2 by 2, so the table at 9, 29 covers x 9-10 and y
  // 29-30, and its far tile 10, 30 is the top-left tile of the barn.
  it("does not fit a building on a far tile of a piece that is there on the order day", () => {
    const result = check(barn, { equipment: [tableAt(9, 29)] });

    expect(result.fits).toBe(false);
    expect(result.blockedTiles).toEqual([{ x: 10, y: 30 }]);
    expect(result.blocker).toEqual({ type: "thing" });
  });

  it("does not fit a building with a piece on the tile below its door", () => {
    // The table at 10, 34 covers the tile below the door at 11, 34.
    const result = check(barn, { equipment: [tableAt(10, 34)] });

    expect(result.fits).toBe(false);
    expect(result.blockedTiles).toEqual([barnDoorTile]);
  });

  // The Cabin at 10, 30 takes items and pieces on its open corner at 10, 32,
  // and blocks them on its porch at 11, 32 and on its solid tiles.
  it("goes down on a piece that is only on its open corner, which shares that tile in the game, and keeps it (🧱)", () => {
    const cabin = building("cabin", 10, 30);
    const chair = equipment("oak_chair", "oak_chair", 10, 32);
    const plan = {
      currentBuildings: [cabin],
      currentCrops: {},
      currentEquipment: byTile([chair]),
      farmMap: testFarmMap,
    };

    expect(check(cabin, { equipment: [chair] }).fits).toBe(true);
    expect([
      getShownDays(plan, cabin).lastDay,
      getShownDays(plan, chair).lastDay,
    ]).toEqual([undefined, undefined]);
  });

  it.each([
    [
      "the porch",
      equipment("oak_chair", "oak_chair", 11, 32),
      [{ x: 11, y: 32 }],
    ],
    [
      "the corner and a solid tile, with 1 box",
      tableAt(9, 31),
      [{ x: 10, y: 31 }],
    ],
  ])(
    "does not go down on a piece on %s of the Cabin on the order day (🚫)",
    (_, piece, blockedTiles) => {
      const result = check(building("cabin", 10, 30), { equipment: [piece] });

      expect(result.fits).toBe(false);
      expect(result.blockedTiles).toEqual(blockedTiles);
    },
  );

  it("goes down before a later piece on the porch of the Cabin, which ends the Cabin on that day (⏳)", () => {
    const cabin = building("cabin", 10, 30);
    const chair = equipment("oak_chair", "oak_chair", 11, 32, {
      dateInstalled: 20,
    });

    expect(check(cabin, { equipment: [chair] }).fits).toBe(true);
    expect(
      getShownDays(
        {
          currentBuildings: [cabin],
          currentCrops: {},
          currentEquipment: byTile([chair]),
          farmMap: testFarmMap,
        },
        cabin,
      ).lastDay,
    ).toBe(19);
  });

  it("fits a building before a later piece on its footprint, which ends the building on the day that the piece goes down (⏳)", () => {
    const table = tableAt(9, 29, 20);

    expect(check(barn, { equipment: [table] }).fits).toBe(true);
    expect(
      getShownDays(
        {
          currentBuildings: [barn],
          currentCrops: {},
          currentEquipment: byTile([table]),
          farmMap: testFarmMap,
        },
        barn,
      ).lastDay,
    ).toBe(19);
  });
});

// The Wrapper is a rug. 12, 31 is a solid tile of the barn.
const rugsFrom = (dateInstalled: number) => [
  equipment("wrapper", "wrapper", 12, 31, { dateInstalled }),
  equipment("wrapper", "wrapper", barnDoorTile.x, barnDoorTile.y, {
    dateInstalled,
  }),
];

describe("a building and a rug", () => {
  it.each([
    ["an earlier day", 0],
    ["the order day", 10],
    ["a later day", 20],
  ])(
    "goes down on a solid tile and on the tile below its door with a rug from %s, and ends neither (🧱)",
    (_, dateInstalled) => {
      const rugs = rugsFrom(dateInstalled);
      const plan = {
        currentBuildings: [barn],
        currentCrops: {},
        currentEquipment: byTile(rugs),
        farmMap: testFarmMap,
      };

      expect(check(barn, { equipment: rugs }).fits).toBe(true);
      expect(
        [barn, ...rugs].map((thing) => getShownDays(plan, thing).lastDay),
      ).toEqual([undefined, undefined, undefined]);
    },
  );

  it("goes down on a rug under the Well, which takes the floors off", () => {
    const well = building("well", 10, 30);
    const rug = equipment("wrapper", "wrapper", 11, 31);

    expect(check(well, { equipment: [rug] }).fits).toBe(true);
    expect(
      getShownDays(
        {
          currentBuildings: [well],
          currentCrops: {},
          currentEquipment: byTile([rug]),
          farmMap: testFarmMap,
        },
        rug,
      ).lastDay,
    ).toBeUndefined();
  });
});
