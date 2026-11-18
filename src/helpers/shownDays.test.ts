import { planBush } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { planRegionErase } from "./regionErase";
import {
  findEarlyEnd,
  getNewThingDays,
  getShownDays,
  getShownPlan,
  getShownPlanBuildings,
  type IPlanThings,
  toStoredBuilding,
} from "./shownDays";
import { canShareTile } from "./tileSharing";

function equipment(
  equipmentId: string,
  skin: string,
  x: number,
  y: number,
  dateInstalled: number,
  overrides: Partial<IInstalledEquipment> = {},
): IInstalledEquipment {
  return {
    dateInstalled,
    equipmentId,
    skin,
    type: "equipment",
    x,
    y,
    ...overrides,
  };
}

const chest = (x: number, y: number, date: number) =>
  equipment("chest", "chest", x, y, date);
const sprinkler = (x: number, y: number, date: number) =>
  equipment("sprinkler", "iridium_sprinkler", x, y, date);
const woodFloor = (x: number, y: number, date: number) =>
  equipment("flooring", "wood_floor", x, y, date);
const chair = (x: number, y: number, date: number) =>
  equipment("oak_chair", "oak_chair", x, y, date);
const wrapper = (x: number, y: number, date: number) =>
  equipment("wrapper", "wrapper", x, y, date);
const grass = (x: number, y: number, date: number) =>
  equipment("grass_starter", "grass_starter", x, y, date);

function parsnip(x: number, y: number, datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", x, y };
}

function tree(
  treeId: string,
  x: number,
  y: number,
  datePlanted: number,
): IPlantedTree {
  return { datePlanted, treeId, type: "tree", x, y };
}

function building(
  buildingId: string,
  x: number,
  y: number,
  datePlaced: number,
  overrides: Partial<IPlannedBuilding> = {},
): IPlannedBuilding {
  return { buildingId, datePlaced, x, y, ...overrides };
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

interface IThings {
  buildings?: IPlannedBuilding[];
  crops?: TPlantedItem[];
  equipment?: IInstalledEquipment[];
}

function planOf({
  buildings = [],
  crops = [],
  equipment: installed = [],
}: IThings): IPlanThings {
  return {
    currentBuildings: buildings,
    currentCrops: byTile(crops),
    currentEquipment: byTile(installed),
    farmMap: testFarmMap,
  };
}

const lastDayIn = (plan: IPlanThings, thing: IPlannedBuilding | TFarmItem) =>
  getShownDays(plan, thing).lastDay;

// The barn at 10, 30 covers x 10-16 and y 30-33, and the Well at 10, 30
// covers x 10-12 and y 30-32.
const tile = { x: 11, y: 31 };

describe("canShareTile", () => {
  it("lets a floor share its tile with an item, in both orders", () => {
    expect(canShareTile(woodFloor(1, 1, 0), chest(1, 1, 5), tile)).toBe(true);
    expect(canShareTile(chest(1, 1, 0), woodFloor(1, 1, 5), tile)).toBe(true);
  });

  it.each<[string, TFarmItem, TFarmItem]>([
    ["2 floors", woodFloor(1, 1, 0), woodFloor(1, 1, 5)],
    ["2 items", chest(1, 1, 0), sprinkler(1, 1, 5)],
    ["a crop and an item", parsnip(1, 1, 0), chest(1, 1, 5)],
    ["a crop and a floor", parsnip(1, 1, 0), woodFloor(1, 1, 5)],
    ["a tree and a floor", tree("apple", 1, 1, 0), woodFloor(1, 1, 5)],
  ])("does not let %s share a tile", (_, a, b) => {
    expect(canShareTile(a, b, tile)).toBe(false);
  });

  it("keeps a floor under a barn, but not under the Well", () => {
    const floor = woodFloor(tile.x, tile.y, 0);

    expect(canShareTile(floor, building("barn", 10, 30, 5), tile)).toBe(true);
    expect(canShareTile(building("well", 10, 30, 5), floor, tile)).toBe(false);
  });

  it("does not let a building share a tile with a crop, an item or a building", () => {
    const barn = building("barn", 10, 30, 5);

    expect(canShareTile(barn, parsnip(tile.x, tile.y, 0), tile)).toBe(false);
    expect(canShareTile(barn, chest(tile.x, tile.y, 0), tile)).toBe(false);
    expect(canShareTile(barn, building("silo", 11, 29, 9), tile)).toBe(false);
  });

  // The Cabin at 10, 30 has an open corner at 10, 32, which takes items, and
  // a porch at 11, 32, which the player walks on but which blocks items.
  it("lets an item share the open corner of a Cabin, in both orders, and not the porch or a solid tile", () => {
    const cabin = building("cabin", 10, 30, 5);
    const corner = { x: 10, y: 32 };

    expect([
      canShareTile(cabin, chest(10, 32, 0), corner),
      canShareTile(chest(10, 32, 9), cabin, corner),
      canShareTile(cabin, parsnip(10, 32, 9), corner),
      canShareTile(cabin, chest(11, 32, 9), { x: 11, y: 32 }),
      canShareTile(cabin, chest(14, 32, 9), { x: 14, y: 32 }),
    ]).toEqual([true, true, false, false, false]);
  });

  it("lets a piece of furniture share a tile with a floor, in both orders, and not with an item or a piece", () => {
    expect([
      canShareTile(woodFloor(1, 1, 0), chair(1, 1, 5), tile),
      canShareTile(chair(1, 1, 0), woodFloor(1, 1, 5), tile),
      canShareTile(chair(1, 1, 0), chair(1, 1, 5), tile),
      canShareTile(chair(1, 1, 0), chest(1, 1, 5), tile),
    ]).toEqual([true, true, false, false]);
  });

  it("lets a piece of furniture share the open corner of a Cabin, in both orders, as an item does, and not the porch or a solid tile (Building.isTilePassable)", () => {
    const cabin = building("cabin", 10, 30, 5);
    const corner = { x: 10, y: 32 };

    expect([
      canShareTile(cabin, chair(10, 32, 0), corner),
      canShareTile(chair(10, 32, 9), cabin, corner),
      canShareTile(cabin, chair(11, 32, 9), { x: 11, y: 32 }),
      canShareTile(chair(14, 32, 0), cabin, { x: 14, y: 32 }),
      canShareTile(cabin, chair(10, 31, 0), { x: 10, y: 31 }),
    ]).toEqual([true, true, false, false, false]);
  });

  // The Wrapper is a rug. tile is a solid tile of the barn, the Well and the
  // Cabin at 10, 30, and 11, 32 is the porch of the Cabin.
  it.each<[string, IPlannedBuilding | TFarmItem, IFarmTile]>([
    ["a floor", woodFloor(11, 31, 5), tile],
    ["a piece of furniture", chair(11, 31, 5), tile],
    ["a table", equipment("oak_table", "oak_table", 10, 30, 5), tile],
    ["an item", chest(11, 31, 5), tile],
    ["a fence", equipment("fence", "wood_fence", 11, 31, 5), tile],
    ["a crop", parsnip(11, 31, 5), tile],
    ["a fruit tree", tree("apple", 11, 31, 5), tile],
    ["a tea bush", tree("tea_bush", 11, 31, 5), tile],
    ["a solid tile of a barn", building("barn", 10, 30, 5), tile],
    ["the Well, which takes the floors off", building("well", 10, 30, 5), tile],
    ["a solid tile of a Cabin", building("cabin", 10, 30, 5), tile],
    ["the porch of a Cabin", building("cabin", 10, 30, 5), { x: 11, y: 32 }],
  ])("lets a rug share a tile with %s, in both orders", (_, other, at) => {
    expect([
      canShareTile(wrapper(at.x, at.y, 0), other, at),
      canShareTile(other, wrapper(at.x, at.y, 9), at),
    ]).toEqual([true, true]);
  });

  it.each<[string, TFarmItem]>([
    ["an item", chest(1, 1, 5)],
    ["a piece of furniture", chair(1, 1, 5)],
    ["a rug", wrapper(1, 1, 5)],
    ["a held thing", equipment("wine", "wine", 1, 1, 5, { slot: "held" })],
  ])("keeps grass under %s, in both orders", (_, other) => {
    expect([
      canShareTile(grass(1, 1, 0), other, tile),
      canShareTile(other, grass(1, 1, 9), tile),
    ]).toEqual([true, true]);
  });

  it.each<[string, TFarmItem]>([
    ["a floor", woodFloor(1, 1, 5)],
    ["grass", grass(1, 1, 5)],
    [
      "blue grass",
      equipment("blue_grass_starter", "blue_grass_starter", 1, 1, 5),
    ],
    ["a crop", parsnip(1, 1, 5)],
    ["a fruit tree", tree("apple", 1, 1, 5)],
    ["a tea bush", tree("tea_bush", 1, 1, 5)],
    ["a wild tree", tree("oak_tree", 1, 1, 5)],
  ])("does not let grass share a tile with %s, in either order", (_, other) => {
    expect([
      canShareTile(grass(1, 1, 0), other, tile),
      canShareTile(other, grass(1, 1, 9), tile),
    ]).toEqual([false, false]);
  });

  // The Cabin at 10, 30 has a porch at 11, 32 that the player walks over.
  it("lets grass share the tiles of a building that the player walks over, and not a solid tile", () => {
    const cabin = building("cabin", 10, 30, 5);
    const porch = { x: 11, y: 32 };

    expect([
      canShareTile(cabin, grass(11, 32, 9), porch),
      canShareTile(grass(11, 32, 9), cabin, porch),
      canShareTile(cabin, grass(11, 31, 9), { x: 11, y: 31 }),
      canShareTile(building("barn", 10, 30, 5), grass(11, 31, 9), tile),
    ]).toEqual([true, true, false, false]);
  });

  it("does not let 2 rugs share a tile, in either order", () => {
    const can = equipment("aluminum_can", "aluminum_can", 1, 1, 0);

    expect([
      canShareTile(wrapper(1, 1, 0), wrapper(1, 1, 5), tile),
      canShareTile(can, wrapper(1, 1, 5), tile),
      canShareTile(wrapper(1, 1, 0), can, tile),
    ]).toEqual([false, false, false]);
  });
});

describe("getShownDays", () => {
  it("ends a piece of furniture when a later thing starts on any tile of its box", () => {
    // The Modern Dining Table at 3, 3 covers x 3-7 and y 3-4.
    const table = equipment(
      "modern_dining_table",
      "modern_dining_table",
      3,
      3,
      0,
    );
    const plan = planOf({
      crops: [parsnip(7, 4, 20)],
      equipment: [table, sprinkler(8, 4, 10)],
    });

    expect(getShownDays(plan, table)).toEqual({ firstDay: 0, lastDay: 19 });
  });

  it("ends a thing on the day that the earliest of the later things that cannot share its tile starts", () => {
    const first = chest(3, 3, 0);
    const plan = planOf({
      crops: [parsnip(3, 3, 20)],
      equipment: [first, sprinkler(3, 3, 10)],
    });

    expect(getShownDays(plan, first)).toEqual({ firstDay: 0, lastDay: 9 });
  });

  it("does not end a floor at a later item, or an item at a later floor", () => {
    const floor = woodFloor(3, 3, 0);
    const item = sprinkler(4, 3, 1);
    const plan = planOf({
      equipment: [floor, sprinkler(3, 3, 5), item, woodFloor(4, 3, 5)],
    });

    expect([lastDayIn(plan, floor), lastDayIn(plan, item)]).toEqual([
      undefined,
      undefined,
    ]);
  });

  it("does not end a thing at a thing that starts on the same day", () => {
    const first = chest(3, 3, 4);

    expect(
      lastDayIn(planOf({ equipment: [first, chest(3, 3, 4)] }), first),
    ).toBe(undefined);
  });

  it("keeps an earlier end that an erase wrote, and the natural end of a crop", () => {
    const erased = { ...chest(3, 3, 0), dateDestroyed: 5 };
    const crop = parsnip(4, 3, 0);
    const plan = planOf({
      crops: [crop],
      equipment: [erased, chest(3, 3, 10), chest(4, 3, 10)],
    });

    expect(lastDayIn(plan, erased)).toBe(4);
    expect(lastDayIn(plan, crop)).toBe(3);
    expect(
      lastDayIn(planOf({ crops: [crop], equipment: [chest(4, 3, 2)] }), crop),
    ).toBe(1);
  });

  it("ends a building on the day that a later building on one of its tiles goes down", () => {
    const barn = building("barn", 10, 30, 0);
    const silo = building("silo", 16, 28, 20);
    const plan = planOf({ buildings: [barn, silo] });
    const shown = getShownPlanBuildings(plan);

    expect([lastDayIn(plan, barn), lastDayIn(plan, silo)]).toEqual([
      19,
      undefined,
    ]);
    expect(shown).toEqual([{ ...barn, dateDestroyed: 20 }, silo]);
    expect(shown.map(toStoredBuilding)).toEqual([barn, silo]);
    expect(toStoredBuilding(shown[0])).toBe(barn);
    expect(plan.currentBuildings).toEqual([barn, silo]);
  });

  it("ends a thing at a later building, and a building at a later thing, on any of its tiles", () => {
    const barn = building("barn", 10, 30, 10);
    const item = chest(12, 31, 0);
    const plan = planOf({
      buildings: [barn],
      crops: [parsnip(16, 33, 30)],
      equipment: [item],
    });

    expect([lastDayIn(plan, item), lastDayIn(plan, barn)]).toEqual([9, 29]);
  });

  // The Cabin at 10, 30 has a solid tile at 11, 31 and a porch at 11, 32.
  it("cuts the grass on all the tiles of a building on its order day, also grass of that day and on its porch, and keeps the grass beside it", () => {
    const cut = [grass(11, 31, 0), grass(11, 32, 0), grass(12, 32, 10)];
    const beside = grass(11, 33, 0);
    const plan = planOf({
      buildings: [building("cabin", 10, 30, 10)],
      equipment: [...cut, beside],
    });

    expect(cut.map((cell) => getShownDays(plan, cell))).toEqual([
      { firstDay: 0, lastDay: 9 },
      { firstDay: 0, lastDay: 9 },
      { firstDay: 10, lastDay: 9 },
    ]);
    expect(lastDayIn(plan, beside)).toBeUndefined();
  });

  it("keeps grass on the porch of a building after its order day, and ends the building at grass on a solid tile", () => {
    const cabin = building("cabin", 10, 30, 0);
    const porchGrass = grass(11, 32, 5);
    const plan = planOf({
      buildings: [cabin],
      equipment: [porchGrass],
    });

    expect([lastDayIn(plan, porchGrass), lastDayIn(plan, cabin)]).toEqual([
      undefined,
      undefined,
    ]);
    expect(
      lastDayIn(
        planOf({ buildings: [cabin], equipment: [grass(11, 31, 5)] }),
        cabin,
      ),
    ).toBe(4);
  });

  it("does not end grass at a later item, and ends grass at a later floor or crop", () => {
    const underChest = grass(3, 3, 0);
    const underFloor = grass(4, 3, 0);
    const underCrop = grass(5, 3, 0);
    const plan = planOf({
      crops: [parsnip(5, 3, 7)],
      equipment: [
        underChest,
        chest(3, 3, 5),
        underFloor,
        woodFloor(4, 3, 6),
        underCrop,
      ],
    });

    expect(
      [underChest, underFloor, underCrop].map((cell) => lastDayIn(plan, cell)),
    ).toEqual([undefined, 5, 6]);
  });

  it("ends the floors under a Well on its order day, also a floor of that day, and keeps them under a barn", () => {
    const floors = [woodFloor(11, 31, 0), woodFloor(12, 32, 10)];
    const underWell = planOf({
      buildings: [building("well", 10, 30, 10)],
      equipment: floors,
    });
    const underBarn = planOf({
      buildings: [building("barn", 10, 30, 10)],
      equipment: floors,
    });

    expect(floors.map((floor) => getShownDays(underWell, floor))).toEqual([
      { firstDay: 0, lastDay: 9 },
      { firstDay: 10, lastDay: 9 },
    ]);
    expect(floors.map((floor) => lastDayIn(underBarn, floor))).toEqual([
      undefined,
      undefined,
    ]);
  });

  // The barn at 10, 30 has the tile below its door at 11, 34.
  it.each<[string, IPlannedBuilding | TFarmItem, number | undefined]>([
    [
      "a crop on a trellis",
      { cropId: "green_bean", datePlanted: 0, type: "crop", x: 11, y: 34 },
      9,
    ],
    ["a tea bush", tree("tea_bush", 11, 34, 0), 9],
    ["a fruit tree", tree("apple", 11, 34, 0), 9],
    ["an item", chest(11, 34, 0), 9],
    ["a solid tile of a building", building("pet_bowl", 10, 34, 0), 9],
    ["a gate", equipment("fence", "gate", 11, 34, 0), undefined],
    ["a crop", parsnip(11, 34, 8), 11],
    ["an open tile of a building", building("pet_bowl", 11, 34, 0), undefined],
    [
      "a crop on a trellis that is planted after the order day",
      { cropId: "green_bean", datePlanted: 12, type: "crop", x: 11, y: 34 },
      27,
    ],
  ])(
    "ends %s below the door on the order day only when it is there before that day and stops the player (L1, U5)",
    (_, thing, lastDay) => {
      const barn = building("barn", 10, 30, 10);
      const plan =
        "buildingId" in thing
          ? planOf({ buildings: [thing, barn] })
          : thing.type === "equipment"
            ? planOf({ buildings: [barn], equipment: [thing] })
            : planOf({ buildings: [barn], crops: [thing] });

      expect(lastDayIn(plan, thing)).toBe(lastDay);
      expect(lastDayIn(plan, barn)).toBeUndefined();
    },
  );

  it("ends a fruit tree at a later fruit tree that is too close, and not at a tea bush", () => {
    const apple = tree("apple", 5, 5, 0);
    const spacedApple = tree("apple", 12, 5, 0);
    const besideTeaBush = tree("apple", 20, 5, 0);
    const teaBush = tree("tea_bush", 30, 5, 0);
    const plan = planOf({
      crops: [
        apple,
        tree("cherry", 7, 7, 10),
        spacedApple,
        tree("cherry", 15, 5, 10),
        besideTeaBush,
        tree("tea_bush", 21, 5, 10),
        teaBush,
        tree("apple", 31, 5, 10),
      ],
    });

    expect(lastDayIn(plan, apple)).toBe(9);
    expect(
      [spacedApple, besideTeaBush, teaBush].map((each) =>
        lastDayIn(plan, each),
      ),
    ).toEqual([undefined, undefined, undefined]);
  });

  it("ends a rug only at a later rug, and no thing at a later rug or a later thing at a rug (⏳)", () => {
    const rug = wrapper(3, 3, 0);
    const crop = parsnip(4, 3, 0);
    const barn = building("barn", 10, 30, 10);
    const items = [
      woodFloor(3, 3, 2),
      chair(3, 3, 5),
      wrapper(4, 3, 1),
      wrapper(11, 31, 0),
      wrapper(12, 32, 20),
    ];
    const others = [barn, ...items];
    const plan = planOf({
      buildings: [barn],
      crops: [crop],
      equipment: [rug, wrapper(3, 3, 30), ...items],
    });

    expect(lastDayIn(plan, rug)).toBe(29);
    expect(lastDayIn(plan, crop)).toBe(
      lastDayIn(planOf({ crops: [crop] }), crop),
    );
    expect(others.map((thing) => lastDayIn(plan, thing))).toEqual(
      others.map(() => undefined),
    );
  });
});

function planWith(things: readonly (IPlannedBuilding | TFarmItem)[]) {
  return planOf({
    buildings: things.filter(
      (thing): thing is IPlannedBuilding => "buildingId" in thing,
    ),
    crops: things.filter(
      (thing): thing is TPlantedItem =>
        !("buildingId" in thing) && thing.type !== "equipment",
    ),
    equipment: things.filter(
      (thing): thing is IInstalledEquipment =>
        !("buildingId" in thing) && thing.type === "equipment",
    ),
  });
}

describe("getNewThingDays", () => {
  it.each<
    [string, IPlannedBuilding | TFarmItem, (IPlannedBuilding | TFarmItem)[]]
  >([
    [
      "an item, past a later floor that shares its tile",
      chest(3, 3, 0),
      [woodFloor(3, 3, 3), chest(3, 3, 10)],
    ],
    [
      "a crop before a later building",
      parsnip(12, 31, 8),
      [building("barn", 10, 30, 10)],
    ],
    [
      "a floor before a later Well",
      woodFloor(11, 31, 0),
      [building("well", 10, 30, 10)],
    ],
    [
      "a fruit tree before a later fruit tree that is too close",
      tree("apple", 5, 5, 0),
      [tree("cherry", 7, 7, 10)],
    ],
    [
      "a crop on a trellis below the door of a later building",
      { cropId: "green_bean", datePlanted: 0, type: "crop", x: 11, y: 34 },
      [building("barn", 10, 30, 10)],
    ],
    [
      "a building before a later item on its tiles",
      building("barn", 10, 30, 5),
      [chest(16, 33, 20)],
    ],
    [
      "a building whose solid tile is below the door of a later building",
      building("shipping_bin", 11, 34, 5),
      [building("barn", 10, 30, 10)],
    ],
    [
      "a Well on a floor of its order day",
      building("well", 10, 30, 10),
      [woodFloor(11, 31, 10)],
    ],
    [
      "an item on the open corner of a later Cabin",
      chest(10, 32, 0),
      [building("cabin", 10, 30, 5)],
    ],
  ])(
    "gives %s the days that it shows once it is in the plan",
    (_, newThing, oldThings) => {
      expect(getNewThingDays(planWith(oldThings), newThing)).toEqual(
        getShownDays(planWith([...oldThings, newThing]), newThing),
      );
    },
  );

  it("ends a new thing at the first later thing that cannot share its tile", () => {
    expect(
      getNewThingDays(
        planWith([woodFloor(3, 3, 3), chest(3, 3, 10)]),
        chest(3, 3, 0),
      ),
    ).toEqual({ firstDay: 0, lastDay: 9 });
  });
});

describe("findEarlyEnd", () => {
  it("gives no end when the later thing starts after the natural end of a crop", () => {
    expect(
      findEarlyEnd(planWith([parsnip(3, 3, 10)]), parsnip(3, 3, 0)),
    ).toBeUndefined();
    expect(
      findEarlyEnd(planWith([parsnip(3, 3, 3)]), parsnip(3, 3, 0)),
    ).toMatchObject({ cause: { day: 3 } });
  });

  it("gives the first later thing, and the tiles of all the later things of that day", () => {
    const later = chest(11, 31, 5);
    const plan = planWith([later, parsnip(13, 32, 5), parsnip(15, 33, 9)]);

    expect(findEarlyEnd(plan, building("barn", 10, 30, 0))).toEqual({
      cause: { day: 5, reason: "tile", thing: later, tile: { x: 11, y: 31 } },
      tiles: [
        { x: 11, y: 31 },
        { x: 13, y: 32 },
      ],
    });
  });

  it("gives the tile of the new tree for a later tree that is too close", () => {
    const cherry = tree("cherry", 7, 7, 10);

    expect(findEarlyEnd(planWith([cherry]), tree("apple", 5, 5, 0))).toEqual({
      cause: {
        day: 10,
        reason: "spacing",
        thing: cherry,
        tile: { x: 5, y: 5 },
      },
      tiles: [{ x: 5, y: 5 }],
    });
  });

  it("gives a later building that needs the tile below its door", () => {
    const barn = building("barn", 10, 30, 10);
    const greenBean: IPlantedCrop = {
      cropId: "green_bean",
      datePlanted: 0,
      type: "crop",
      x: 11,
      y: 34,
    };

    expect(findEarlyEnd(planWith([barn]), greenBean)).toEqual({
      cause: { day: 10, reason: "door", thing: barn, tile: { x: 11, y: 34 } },
      tiles: [{ x: 11, y: 34 }],
    });
  });
});

describe("getShownPlan", () => {
  it("keeps the objects of the plan when nothing ends early, and gives the same objects each time", () => {
    const plan = planOf({ equipment: [chest(3, 3, 0)] });
    const shown = getShownPlan(plan);

    expect(shown.currentCrops).toBe(plan.currentCrops);
    expect(shown.currentEquipment).toBe(plan.currentEquipment);
    expect(shown.currentBuildings).toBe(plan.currentBuildings);
    expect(getShownPlan(plan).currentEquipment).toBe(shown.currentEquipment);
  });

  it("has a copy with the shown end of each thing that ends early, and leaves the plan as it is", () => {
    const first = chest(3, 3, 0);
    const later = chest(3, 3, 10);
    const plan = planOf({ equipment: [first, later] });

    expect(getShownPlan(plan).currentEquipment).toEqual(
      byTile([{ ...first, dateDestroyed: 10 }, later]),
    );
    expect(plan.currentEquipment).toEqual(byTile([chest(3, 3, 0), later]));
  });
});

function erase(plan: IPlanThings, { x, y }: IFarmTile, date: number) {
  const {
    buildings,
    crops,
    equipment: installed,
  } = planRegionErase(plan, testFarmMap, { x1: x, x2: x, y1: y, y2: y }, date);

  return {
    ...plan,
    currentBuildings: buildings,
    currentCrops: crops,
    currentEquipment: installed,
  };
}

describe("an erase and the shown days", () => {
  it("takes a crop, a tree, an item and a floor out of the plan with an erase on their first day", () => {
    const plan = planOf({
      crops: [parsnip(3, 3, 5), tree("apple", 4, 3, 5)],
      equipment: [chest(5, 3, 5), woodFloor(6, 3, 5)],
    });
    const erased = planRegionErase(
      plan,
      testFarmMap,
      { x1: 3, x2: 6, y1: 3, y2: 3 },
      5,
    );

    expect(erased.crops).toEqual({ 3: { 3: [], 4: [] } });
    expect(erased.equipment).toEqual({ 3: { 5: [], 6: [] } });
  });

  it("keeps the end of a thing as a stored end when the erase takes out the later thing that ended it", () => {
    const first = chest(3, 3, 0);
    const plan = planOf({ equipment: [first, chest(3, 3, 10)] });

    expect(lastDayIn(plan, first)).toBe(9);

    const after = erase(plan, { x: 3, y: 3 }, 10);
    const [kept] = after.currentEquipment[3][3];

    expect(after.currentEquipment).toEqual(
      byTile([{ ...first, dateDestroyed: 10 }]),
    );
    expect(lastDayIn(after, kept)).toBe(9);
    expect(first.dateDestroyed).toBeUndefined();
  });

  it("keeps the end of a thing when the erase ends the later thing on a later day", () => {
    const first = chest(3, 3, 0);
    const after = erase(
      planOf({ equipment: [first, chest(3, 3, 10)] }),
      { x: 3, y: 3 },
      12,
    );

    expect(after.currentEquipment).toEqual(
      byTile([first, { ...chest(3, 3, 10), dateDestroyed: 12 }]),
    );
    expect(lastDayIn(after, first)).toBe(9);
  });

  it("keeps the end of a floor that a Well took off when the erase takes the Well out of the plan, and the item on the floor stays", () => {
    const floor = woodFloor(tile.x, tile.y, 0);
    const item = sprinkler(tile.x, tile.y, 20);
    const plan = planOf({
      buildings: [building("well", 10, 30, 10, { dateDestroyed: 15 })],
      equipment: [floor, item],
    });

    expect(lastDayIn(plan, floor)).toBe(9);

    const after = erase(plan, { x: 12, y: 32 }, 10);
    const [keptFloor] = after.currentEquipment[tile.y][tile.x];

    expect(after.currentBuildings).toEqual([]);
    expect(after.currentEquipment).toEqual(
      byTile([{ ...floor, dateDestroyed: 10 }, item]),
    );
    expect(lastDayIn(after, keptFloor)).toBe(9);
  });

  it("keeps the end of a floor at the Well that the erase takes out, and not at a second Well that comes later", () => {
    const floor = woodFloor(tile.x, tile.y, 0);
    const secondWell = building("well", 10, 30, 20);
    const plan = planOf({
      buildings: [
        building("well", 10, 30, 10, { dateDestroyed: 15 }),
        secondWell,
      ],
      equipment: [floor],
    });

    const after = erase(plan, { x: 12, y: 32 }, 10);
    const [keptFloor] = after.currentEquipment[tile.y][tile.x];

    expect(after.currentBuildings).toEqual([secondWell]);
    expect(keptFloor).toEqual({ ...floor, dateDestroyed: 10 });
    expect(lastDayIn(after, keptFloor)).toBe(9);
  });

  // The barn at 10, 30 has the tile below its door at 11, 34.
  it("keeps the end of a thing below the door of a building that the erase takes out", () => {
    const item = chest(11, 34, 0);
    const plan = planOf({
      buildings: [building("barn", 10, 30, 10)],
      equipment: [item],
    });

    expect(lastDayIn(plan, item)).toBe(9);

    const after = erase(plan, { x: 12, y: 32 }, 10);
    const [kept] = after.currentEquipment[34][11];

    expect(after.currentBuildings).toEqual([]);
    expect(kept).toEqual({ ...item, dateDestroyed: 10 });
    expect(lastDayIn(after, kept)).toBe(9);
  });

  it("keeps the end of a fruit tree when the erase takes out the later fruit tree that is too close", () => {
    const apple = tree("apple", 5, 5, 0);
    const plan = planOf({ crops: [apple, tree("cherry", 7, 7, 10)] });

    expect(lastDayIn(plan, apple)).toBe(9);

    const after = erase(plan, { x: 7, y: 7 }, 10);
    const [kept] = after.currentCrops[5][5];

    expect(after.currentCrops).toEqual({
      5: { 5: [{ ...apple, dateDestroyed: 10 }] },
      7: { 7: [] },
    });
    expect(lastDayIn(after, kept)).toBe(9);
  });

  it("does not take back a floor that a Well ended when the erase is on a later day of the floor's tile", () => {
    const floor = woodFloor(tile.x, tile.y, 0);
    const well = building("well", 10, 30, 10);
    const after = erase(
      planOf({ buildings: [well], equipment: [floor] }),
      tile,
      12,
    );

    expect(after.currentBuildings).toEqual([{ ...well, dateDestroyed: 12 }]);
    expect(after.currentEquipment).toEqual(byTile([floor]));
    expect(lastDayIn(after, floor)).toBe(9);
  });
});

// A bush of the farm map starts on day 0, and only a plan from before the
// bushes were things of the plan has a later thing on its tiles.
describe("the days of a bush of the farm map", () => {
  const bush = planBush("medium", { x: 20, y: 40 });
  const fixedBush = planBush("small", { x: 25, y: 40 }, { destroyable: false });

  it("ends a destroyable bush on the first day of a later thing on any of its tiles, or below a door there", () => {
    // A barn at 20, 36 has the tile below its door at 21, 40.
    const barn = building("barn", 20, 36, 7);

    expect(lastDayIn(planOf({ crops: [bush, parsnip(21, 40, 5)] }), bush)).toBe(
      4,
    );
    expect(lastDayIn(planOf({ buildings: [barn], crops: [bush] }), bush)).toBe(
      6,
    );
  });

  it("never ends a bush that the game cannot cut, and does not end the later thing on it", () => {
    const crop = parsnip(25, 40, 5);
    const barn = building("barn", 24, 36, 7);
    const plan = planOf({ buildings: [barn], crops: [fixedBush, crop] });

    expect(getShownDays(plan, fixedBush)).toEqual({ firstDay: 0 });
    expect(getShownDays(plan, crop)).toEqual(
      getShownDays(planOf({ crops: [crop] }), crop),
    );
  });

  it("shares no tile, also not with a rug or a held thing", () => {
    const tile = { x: 20, y: 40 };

    expect(
      [wrapper(20, 40, 0), grass(20, 40, 0), woodFloor(20, 40, 0)].map(
        (thing) => canShareTile(bush, thing, tile),
      ),
    ).toEqual([false, false, false]);
    expect(
      canShareTile(bush, { ...chest(20, 40, 0), slot: "held" }, tile),
    ).toBe(false);
  });
});
