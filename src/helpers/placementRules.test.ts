import {
  makeTestFarmMapFile,
  testFarmMap,
  testRuleFlags,
} from "../__mocks__/testFarmMap";
import { decodeFarmMap } from "./farmMap";
import { canInstallAt, canPlantAt, canWalkAt } from "./placementRules";
import { getScarecrowMap, getSoilMap } from "./soilMaps";

type TKind = "crop" | "fence" | "floor" | "scarecrow" | "sprinkler";

const equipmentByKind: Record<
  Exclude<TKind, "crop">,
  Pick<IInstalledEquipment, "equipmentId" | "skin">
> = {
  fence: { equipmentId: "fence", skin: "wood_fence" },
  floor: { equipmentId: "flooring", skin: "wood_floor" },
  scarecrow: { equipmentId: "scarecrow", skin: "scarecrow" },
  sprinkler: { equipmentId: "sprinkler", skin: "quality_sprinkler" },
};

function canPut(map: IFarmMap, kind: TKind, x: number, y: number) {
  return kind === "crop"
    ? canPlantAt(map, x, y)
    : canInstallAt(map, equipmentByKind[kind], x, y);
}

function mapWithRow(row: string) {
  const file = makeTestFarmMapFile(row.length, 1);
  file.farm.rules = { flags: testRuleFlags, planes: [[row]] };

  return decodeFarmMap("row", file);
}

const kinds: TKind[] = ["crop", "fence", "floor", "scarecrow", "sprinkler"];

const allowedOn = (map: IFarmMap, x: number, y: number) =>
  kinds.filter((kind) => canPut(map, kind, x, y));

describe("placement rules from the export flags", () => {
  // 0: no flags, z: tillable + buildable + floorable,
  // N: tillable + blocked + floorable (a NoFurniture tile), g: blocked,
  // w: floorable, 1: tillable, F: tillable + noSprinklers + floorable
  const map = mapWithRow("0zNgw1F");

  it.each([
    ["no flags", 0, ["fence", "scarecrow", "sprinkler"]],
    ["tillable, buildable and floorable", 1, kinds],
    ["tillable, blocked and floorable", 2, ["crop", "floor"]],
    ["blocked", 3, []],
    ["floorable", 4, ["fence", "floor", "scarecrow", "sprinkler"]],
    ["tillable", 5, ["fence", "scarecrow", "sprinkler"]],
    [
      "tillable, noSprinklers and floorable",
      6,
      ["crop", "fence", "floor", "scarecrow"],
    ],
  ] as const)("on a tile with %s, allows %j", (_, x, allowed) => {
    expect(allowedOn(map, x, 0)).toEqual(allowed);
  });

  it.each(kinds)("does not allow a %s off the map", (kind) => {
    expect(
      [
        [-1, 0],
        [7, 0],
        [0, 1],
      ].some(([x, y]) => canPut(map, kind, x, y)),
    ).toBe(false);
  });

  it.each(kinds)(
    "allows a %s on the far tiles of a farm that is bigger than 80 by 65, and not past them",
    (kind) => {
      const bigMap = decodeFarmMap("big", makeTestFarmMapFile(110, 110));

      expect(
        [
          [109, 109],
          [100, 75],
          [110, 0],
          [0, 110],
        ].map(([x, y]) => canPut(bigMap, kind, x, y)),
      ).toEqual([true, true, false, false]);
    },
  );
});

describe("placement on the default buildings", () => {
  it.each([
    ["the greenhouse top-left", 25, 10],
    ["the greenhouse bottom-right", 31, 15],
    ["the farmhouse wall", 59, 12],
    ["the farmhouse steps", 64, 16],
    ["the mailbox", 68, 16],
    ["the pet bowl", 53, 7],
    ["the shipping bin", 72, 14],
  ])("allows only floors on %s", (_, x, y) => {
    expect(allowedOn(testFarmMap, x, y)).toEqual(["floor"]);
  });

  it.each([
    ["beside the greenhouse", 24, 10],
    ["on the greenhouse path", 28, 17],
    ["on the farmhouse porch", 60, 15],
  ])("allows all but crops %s", (_, x, y) => {
    expect(allowedOn(testFarmMap, x, y)).toEqual([
      "fence",
      "floor",
      "scarecrow",
      "sprinkler",
    ]);
  });

  it("allows only crops and floors in front of the farmhouse door", () => {
    expect(allowedOn(testFarmMap, 64, 17)).toEqual(["crop", "floor"]);
  });

  it.each([
    ["beside the greenhouse rules", 22, 10],
    ["below the greenhouse rules", 25, 18],
    ["beside the farmhouse", 57, 14],
    ["beside the shipping bin", 73, 14],
  ])("allows everything %s", (_, x, y) => {
    expect(allowedOn(testFarmMap, x, y)).toEqual(kinds);
  });

  it("allows a sprinkler where a building hides the noSprinklers of the map", () => {
    const file = makeTestFarmMapFile();
    const porchRow = file.farm.rules.planes[0][15];
    file.farm.rules.planes[0][15] = `${porchRow.slice(0, 60)}F${porchRow.slice(61)}`;
    const map = decodeFarmMap("porch", file);

    expect(canPut(map, "sprinkler", 60, 15)).toBe(true);
  });
});

describe("ranges", () => {
  it("protects only the tiles in range where a crop can go", () => {
    const map = mapWithRow("zNgw1F0");
    const scarecrowMap = getScarecrowMap(
      {
        0: {
          0: [
            {
              dateInstalled: 0,
              equipmentId: "scarecrow",
              skin: "scarecrow",
              type: "equipment",
              x: 0,
              y: 0,
            },
          ],
        },
      },
      0,
      map,
    );

    expect(
      [...scarecrowMap.keys()].filter((x) => scarecrowMap[x]?.[0] === 0),
    ).toEqual([0, 1, 5]);
  });

  it("waters only the tiles in range where a crop can go and sprinklers work", () => {
    const map = mapWithRow("zFzNg");
    const soilMap = getSoilMap(
      {
        0: {
          2: [
            {
              dateInstalled: 0,
              equipmentId: "sprinkler",
              skin: "iridium_sprinkler",
              type: "equipment",
              x: 2,
              y: 0,
            },
          ],
        },
      },
      0,
      map,
    );

    expect([...soilMap.keys()].filter((x) => soilMap[x]?.[0] === 0)).toEqual([
      0, 3,
    ]);
  });

  it("waters and protects no tile under a planned building while it is there", () => {
    const sprinkler: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "sprinkler",
      skin: "sprinkler",
      type: "equipment",
      x: 10,
      y: 10,
    };
    const scarecrow: IInstalledEquipment = {
      ...sprinkler,
      equipmentId: "scarecrow",
      skin: "scarecrow",
    };
    const shippingBin: IPlannedBuilding = {
      buildingId: "shipping_bin",
      dateDestroyed: 9,
      datePlaced: 5,
      x: 11,
      y: 10,
    };
    const wateredOn = (date: number) => {
      const soilMap = getSoilMap(
        { 10: { 10: [sprinkler] } },
        date,
        testFarmMap,
        [shippingBin],
      );

      return soilMap[11]?.[10];
    };
    const protectedOn = (date: number) =>
      getScarecrowMap({ 10: { 10: [scarecrow] } }, date, testFarmMap, [
        shippingBin,
      ])[11]?.[10];

    expect([4, 5, 9].map(wateredOn)).toEqual([0, undefined, 0]);
    expect([4, 5, 9].map(protectedOn)).toEqual([0, undefined, 0]);
  });

  it("waters no tile under the box of a piece of furniture", () => {
    const sprinkler: IInstalledEquipment = {
      dateInstalled: 0,
      equipmentId: "sprinkler",
      skin: "sprinkler",
      type: "equipment",
      x: 10,
      y: 10,
    };
    // The Oak Table at 8, 9 covers x 8-9 and y 9-10, so its far tile 9, 10 is
    // beside the sprinkler.
    const table: IInstalledEquipment = {
      ...sprinkler,
      equipmentId: "oak_table",
      skin: "oak_table",
      x: 8,
      y: 9,
    };
    const soilMap = getSoilMap(
      { 9: { 8: [table] }, 10: { 10: [sprinkler] } },
      0,
      testFarmMap,
    );

    expect([soilMap[9]?.[10], soilMap[11]?.[10]]).toEqual([undefined, 0]);
  });
});

describe("placement on planned buildings", () => {
  const barn: IPlannedBuilding = {
    buildingId: "barn",
    dateDestroyed: 30,
    datePlaced: 10,
    x: 10,
    y: 30,
  };
  const days = (firstDay: number, lastDay?: number) => ({
    buildings: [barn],
    firstDay,
    lastDay,
  });

  it("allows only floors on a footprint tile while the building is there", () => {
    expect(
      kinds.filter((kind) =>
        kind === "crop"
          ? canPlantAt(testFarmMap, 12, 31, days(10, 10))
          : canInstallAt(
              testFarmMap,
              equipmentByKind[kind],
              12,
              31,
              days(10, 10),
            ),
      ),
    ).toEqual(["floor"]);
  });

  it("allows a thing whose days end before the building comes, or start after it goes", () => {
    expect(canPlantAt(testFarmMap, 12, 31, days(0, 9))).toBe(true);
    expect(canPlantAt(testFarmMap, 12, 31, days(0, 10))).toBe(false);
    expect(
      canInstallAt(testFarmMap, equipmentByKind.scarecrow, 12, 31, days(0)),
    ).toBe(false);
    expect(
      canInstallAt(testFarmMap, equipmentByKind.scarecrow, 12, 31, days(30)),
    ).toBe(true);
  });

  it("does not allow a floor under a planned Well", () => {
    const well: IPlannedBuilding = {
      buildingId: "well",
      datePlaced: 10,
      x: 10,
      y: 30,
    };

    expect(
      canInstallAt(testFarmMap, equipmentByKind.floor, 11, 31, {
        buildings: [well],
        firstDay: 0,
      }),
    ).toBe(false);
  });
});

describe("placement of grass", () => {
  const starter = { equipmentId: "grass_starter", skin: "grass_starter" };
  const blueStarter = {
    equipmentId: "blue_grass_starter",
    skin: "blue_grass_starter",
  };

  // z: tillable + buildable + floorable, N: tillable + blocked + floorable,
  // M: blocked + floorable, w: floorable, 1: tillable, g: blocked
  it.each([
    ["tillable, buildable and floorable", 0, true],
    ["tillable, blocked and floorable", 1, true],
    ["blocked and floorable", 2, true],
    ["floorable", 3, true],
    ["tillable", 4, false],
    ["blocked", 5, false],
  ] as const)("on a tile that is %s, allows grass: %j", (_, x, isAllowed) => {
    const map = mapWithRow("zNMw1g");

    expect([
      canInstallAt(map, starter, x, 0),
      canInstallAt(map, blueStarter, x, 0),
    ]).toEqual([isAllowed, isAllowed]);
  });

  // The farmhouse at 59, 12 walks over 60-66, 15 and 63-65, 16, and the pet
  // bowl at 53, 7 is solid only at 54, 7.
  it.each([
    ["the farmhouse porch", 60, 15, true],
    ["the farmhouse steps", 64, 16, true],
    ["the open tile of the pet bowl", 53, 7, true],
    ["the farmhouse wall", 59, 12, false],
    ["the solid tile of the pet bowl", 54, 7, false],
    ["the greenhouse", 28, 12, false],
    ["the shipping bin", 72, 14, false],
  ] as const)("on %s, allows grass: %j", (_, x, y, isAllowed) => {
    expect(canInstallAt(testFarmMap, starter, x, y)).toBe(isAllowed);
  });

  // The Cabin at 10, 30 has a solid tile at 11, 31 and a porch at 11, 32.
  it("allows grass on the porch of a planned Cabin while it is there, and on a solid tile only before it comes or after it goes", () => {
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      dateDestroyed: 30,
      datePlaced: 10,
      x: 10,
      y: 30,
    };
    const grassOn = (
      x: number,
      y: number,
      firstDay: number,
      lastDay?: number,
    ) =>
      canInstallAt(testFarmMap, starter, x, y, {
        buildings: [cabin],
        firstDay,
        lastDay,
      });

    expect([
      grassOn(11, 32, 10),
      grassOn(11, 31, 10, 20),
      grassOn(11, 31, 0, 9),
      grassOn(11, 31, 30),
    ]).toEqual([true, false, true, true]);
  });
});

// The second plane holds the noFurniture flag of the export: 1.
function mapWithPlanes(row: string, furnitureRow: string) {
  const file = makeTestFarmMapFile(row.length, 1);
  file.farm.rules = { flags: testRuleFlags, planes: [[row], [furnitureRow]] };

  return decodeFarmMap("planes", file);
}

describe("placement of a piece of furniture", () => {
  const chair = { equipmentId: "oak_chair", skin: "oak_chair" };
  const chest = { equipmentId: "chest", skin: "chest" };
  const rug = { equipmentId: "wrapper", skin: "wrapper" };

  // z: tillable + buildable + floorable, N: tillable + blocked + floorable,
  // g: blocked, 4: water, w: floorable, 0: no flags
  const map = mapWithPlanes("zzNg4w0", "0100000");

  it.each([
    ["grass", 0, true],
    ["a tile that the game marks NoFurniture", 1, false],
    ["a blocked tile that takes a floor", 2, false],
    ["a blocked tile", 3, false],
    ["water", 4, false],
    ["a tile that is only floorable", 5, true],
    ["a tile with no flags", 6, true],
  ] as const)("on %s, allows a piece: %j", (_, x, isAllowed) => {
    expect(canInstallAt(map, chair, x, 0)).toBe(isAllowed);
  });

  it("does not allow a piece off the map", () => {
    expect(
      [
        [-1, 0],
        [7, 0],
        [0, 1],
      ].some(([x, y]) => canInstallAt(map, chair, x, y)),
    ).toBe(false);
  });

  it.each([
    ["the pet bowl", 53, 7],
    ["the shipping bin", 72, 14],
    ["the greenhouse", 28, 12],
    ["the farmhouse wall", 60, 14],
  ])("does not allow a piece on %s", (_, x, y) => {
    expect(canInstallAt(testFarmMap, chair, x, y)).toBe(false);
  });

  // The farmhouse at 59, 12 has its deck at x 60-62 and y 15, which the
  // player walks on, then its porch at x 63-66, the steps at 63-65, 16 and
  // the tile below the door at 64, 17, which the game marks NoFurniture.
  it.each([
    ["the deck", 60, 15, true],
    ["the far end of the deck", 62, 15, true],
    ["the porch", 63, 15, false],
    ["the steps", 64, 16, false],
    ["the tile below the door", 64, 17, false],
  ] as const)(
    "on %s of the farmhouse, allows a piece as a chest: %j (Building.isTilePassable)",
    (_, x, y, isAllowed) => {
      expect([
        canInstallAt(testFarmMap, chair, x, y),
        canInstallAt(testFarmMap, chest, x, y),
      ]).toEqual([isAllowed, isAllowed]);
    },
  );

  describe("on a planned Cabin", () => {
    // The Cabin at 10, 30 takes items on its corner at 10, 32, and blocks
    // them on its porch at 11, 32 and on its solid tiles.
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      datePlaced: 10,
      x: 10,
      y: 30,
    };
    const days = (firstDay: number, lastDay?: number) => ({
      buildings: [cabin],
      firstDay,
      lastDay,
    });

    it("allows a piece on its open corner while it stands, as a chest", () => {
      expect(canInstallAt(testFarmMap, chair, 10, 32, days(20))).toBe(true);
      expect(canInstallAt(testFarmMap, chest, 10, 32, days(20))).toBe(true);
    });

    it.each([
      ["the porch", 11, 32],
      ["a solid tile", 10, 31],
    ])(
      "does not allow a piece on %s while it stands, only before it",
      (_, x, y) => {
        expect(canInstallAt(testFarmMap, chair, x, y, days(20))).toBe(false);
        expect(canInstallAt(testFarmMap, chair, x, y, days(0, 9))).toBe(true);
      },
    );

    it.each([
      ["the porch", 11, 32],
      ["a solid tile", 10, 31],
      ["the open corner", 10, 32],
    ])(
      "allows a rug on %s on any day, because the Cabin goes on a rug in the game (tileSharing)",
      (_, x, y) => {
        expect([
          canInstallAt(testFarmMap, rug, x, y, days(20)),
          canInstallAt(testFarmMap, rug, x, y, days(0)),
        ]).toEqual([true, true]);
      },
    );
  });

  describe("a rug", () => {
    it("is refused on the same tiles of the map as a piece", () => {
      expect(
        [0, 1, 2, 3, 4, 5, 6].map((x) => canInstallAt(map, rug, x, 0)),
      ).toEqual([true, false, false, false, false, true, true]);
    });

    it.each([
      ["the pet bowl", 53, 7],
      ["the shipping bin", 72, 14],
      ["the greenhouse", 28, 12],
      ["the farmhouse wall", 60, 14],
      ["the farmhouse porch", 63, 15],
    ])(
      "does not go on %s, which stands from the first day, also with planned buildings",
      (_, x, y) => {
        expect([
          canInstallAt(testFarmMap, rug, x, y),
          canInstallAt(testFarmMap, rug, x, y, {
            buildings: [{ buildingId: "silo", datePlaced: 5, x: 0, y: 0 }],
            firstDay: 0,
          }),
        ]).toEqual([false, false]);
      },
    );

    it("goes on the deck of the farmhouse", () => {
      expect(canInstallAt(testFarmMap, rug, 60, 15)).toBe(true);
    });
  });
});

describe("canWalkAt", () => {
  const noBuildings = { buildings: [], firstDay: 0 };

  it.each([
    ["no flags", 0, false],
    ["tillable, buildable and floorable", 1, true],
    ["tillable, blocked and floorable (a NoFurniture tile)", 2, true],
    ["blocked", 3, false],
    ["floorable", 4, true],
    ["tillable", 5, false],
  ] as const)("on a tile with %s, is %j", (_, x, isWalkable) => {
    expect(canWalkAt(mapWithRow("0zNgw1F"), x, 0, noBuildings)).toBe(
      isWalkable,
    );
  });

  it("is false off the map", () => {
    expect(canWalkAt(testFarmMap, -1, 0, noBuildings)).toBe(false);
  });

  it("is false on the solid tiles of a fixed building, but not on its open tiles", () => {
    const { farmhouse } = testFarmMap.spots;

    expect(
      [farmhouse.y, farmhouse.y + 3].map((y) =>
        canWalkAt(testFarmMap, farmhouse.x + 1, y, noBuildings),
      ),
    ).toEqual([false, true]);
  });

  it("is false on the solid tiles of a planned building only while it is there", () => {
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      dateDestroyed: 30,
      datePlaced: 10,
      x: 10,
      y: 30,
    };
    const walkableOn = (x: number, y: number, firstDay: number) =>
      canWalkAt(testFarmMap, x, y, { buildings: [cabin], firstDay });

    expect([walkableOn(10, 31, 0), walkableOn(10, 31, 30)]).toEqual([
      false,
      true,
    ]);
    expect(walkableOn(10, 32, 0)).toBe(true);
  });
});
