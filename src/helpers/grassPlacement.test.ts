import { planBush } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  byTile,
  cursorOn,
  drag,
  eraseOn,
  thing,
} from "../__mocks__/testHolders";
import { checkBuildingToPlace } from "./buildingPlacement";
import type { IDragRegion } from "./dragPlacement";
import { describeEarlyEnds } from "./earlyEndReasons";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";
import { canBeHeld, canHold } from "./holders";
import { checkCropsToPlant, type ICurrentItems } from "./itemPlacement";
import { planRegionErase } from "./regionErase";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";
import { getTooltipText } from "./tooltip";
import { getGrowthBlockersOn } from "./treeGrowth";
import { checkTreesToPlant } from "./treePlacement";

const date = 5;
const tile = { x: 20, y: 20 };

const grassOn = (at: IFarmTile, dateInstalled = date) =>
  thing("grass_starter", at, dateInstalled);
const blueGrassOn = (at: IFarmTile, dateInstalled = date) =>
  thing("blue_grass_starter", at, dateInstalled);

function parsnipOn({ x, y }: IFarmTile, datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", x, y };
}

function treeOn(
  treeId: string,
  { x, y }: IFarmTile,
  datePlanted: number,
): IPlantedTree {
  return { datePlanted, treeId, type: "tree", x, y };
}

function building(
  buildingId: string,
  { x, y }: IFarmTile,
  datePlaced: number,
): IPlannedBuilding {
  return { buildingId, datePlaced, x, y };
}

interface IPlanParts {
  buildings?: IPlannedBuilding[];
  crops?: TPlantedItem[];
  equipment?: IInstalledEquipment[];
}

function planWith({
  buildings = [],
  crops = [],
  equipment = [],
}: IPlanParts = {}): IPlanThings {
  return {
    currentBuildings: buildings,
    currentCrops: byTile(crops),
    currentEquipment: byTile(equipment),
    farmMap: testFarmMap,
  };
}

const paint = (region: IDragRegion, plan: ICurrentItems, on = date) =>
  drag("grass_starter", region, on, plan);

const isPainted = (plan: ICurrentItems, at = tile, on = date) =>
  paint(cursorOn(at), plan, on).installableEquipment.length === 1;

describe("painting grass with a starter", () => {
  it("puts full grass on each tile of a drag, with no gap, and 1 grass with a click", () => {
    const check = paint({ x1: 22, x2: 20, y1: 21, y2: 20 }, planWith());

    expect(check.installableEquipment).toHaveLength(6);
    expect(check.gapTiles).toEqual([]);
    expect(check.installableEquipment.map(({ slot }) => slot)).toEqual(
      Array.from({ length: 6 }, () => undefined),
    );
    expect(paint(cursorOn(tile), planWith()).installableEquipment).toEqual([
      grassOn(tile),
    ]);
  });

  it("paints blue grass with a Blue Grass Starter", () => {
    expect(
      drag("blue_grass_starter", cursorOn(tile), date, planWith())
        .installableEquipment,
    ).toEqual([blueGrassOn(tile)]);
  });

  it("does not paint grass on a bush of the farm map", () => {
    const check = checkEquipmentDrag(
      equipmentForRegion(
        { id: "grass_starter", type: "equipment" },
        cursorOn(tile),
        date,
      ),
      planWith({ crops: [planBush("small", tile)] }),
      testFarmMap,
    );

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual([tile]);
  });
});

// The game puts an object or a piece of furniture on grass, and the grass
// stays under it. The plan takes both click orders.
describe("grass and the things that go on it", () => {
  it.each([
    ["a chest", "chest"],
    ["a piece of furniture", "oak_chair"],
    ["a rug", "wrapper"],
    ["a sprinkler", "sprinkler"],
  ])("keeps grass under %s, in both click orders", (_, equipmentId) => {
    const onGrass = drag(
      equipmentId,
      cursorOn(tile),
      date,
      planWith({ equipment: [grassOn(tile, 0)] }),
    );
    const under = thing(equipmentId, tile, 0);

    expect(onGrass.installableEquipment).toEqual([
      thing(equipmentId, tile, date),
    ]);
    expect(isPainted(planWith({ equipment: [under] }))).toBe(true);
    expect(
      getShownDays(planWith({ equipment: [under, grassOn(tile)] }), under),
    ).toEqual({ firstDay: 0, lastDay: undefined });
  });
});

type TPutOn = (plan: ICurrentItems) => boolean;

function putOn(equipmentId: string): TPutOn {
  return (plan) => {
    const check = drag(equipmentId, cursorOn(tile), date, plan);

    return check.installableEquipment.length === 1;
  };
}

function plantOn(cropId: string): TPutOn {
  return (plan) => {
    const crop = { ...parsnipOn(tile, date), cropId };

    return (
      checkCropsToPlant([crop], plan, testFarmMap).plantableCrops.length === 1
    );
  };
}

function growOn(treeId: string): TPutOn {
  return (plan) => {
    const tree = treeOn(treeId, tile, date);

    return (
      checkTreesToPlant([tree], plan, testFarmMap).plantableTrees.length === 1
    );
  };
}

describe("the things that do not share a tile with grass", () => {
  it.each<[string, TFarmItem, TPutOn]>([
    ["a floor", thing("flooring", tile, 0), putOn("flooring")],
    ["grass", grassOn(tile, 0), putOn("grass_starter")],
    ["blue grass", blueGrassOn(tile, 0), putOn("blue_grass_starter")],
    ["a crop", parsnipOn(tile, date - 1), plantOn("parsnip")],
    ["a fruit tree", treeOn("apple", tile, 0), growOn("apple")],
    ["a tea bush", treeOn("tea_bush", tile, 0), growOn("tea_bush")],
    ["a wild tree", treeOn("oak_tree", tile, 0), growOn("oak_tree")],
  ])(
    "refuses grass on %s, and refuses the same thing on grass (🚫)",
    (_, old, putNew) => {
      const plan = planWith(
        old.type === "equipment" ? { equipment: [old] } : { crops: [old] },
      );
      const grassPlan = planWith({ equipment: [grassOn(tile, 0)] });

      expect(isPainted(plan)).toBe(false);
      expect(paint(cursorOn(tile), plan).blockedTiles).toEqual([tile]);
      expect(putNew(grassPlan)).toBe(false);
      expect(putNew(planWith())).toBe(true);
    },
  );

  it("puts grass down before a later floor, crop or tree, and ends it on that day (⏳)", () => {
    const grass = grassOn(tile, date);

    expect(
      [
        planWith({ equipment: [thing("flooring", tile, 9)] }),
        planWith({ crops: [parsnipOn(tile, 9)] }),
        planWith({ crops: [treeOn("oak_tree", tile, 9)] }),
      ].map((plan) => findEarlyEnd(plan, grass)?.cause),
    ).toMatchObject([
      { day: 9, reason: "tile" },
      { day: 9, reason: "tile" },
      { day: 9, reason: "tile" },
    ]);
  });

  it("puts a floor down before later grass, and ends it on that day (⏳)", () => {
    const plan = planWith({ equipment: [grassOn(tile, 9)] });

    expect(putOn("flooring")(plan)).toBe(true);
    expect(
      findEarlyEnd(plan, thing("flooring", tile, date))?.cause,
    ).toMatchObject({ day: 9, reason: "tile" });
  });
});

// The Barn at 10, 30 covers x 10-16 and y 30-33. The Cabin at 10, 30 has a
// solid tile at 11, 31 and a porch at 11, 32 that the player walks over.
describe("grass and the buildings", () => {
  const barnTile = { x: 11, y: 31 };
  const porch = { x: 11, y: 32 };

  it("puts a barn down on grass, which the barn cuts on its order day", () => {
    const grass = grassOn(barnTile, 0);
    const barn = building("barn", { x: 10, y: 30 }, 10);
    const check = checkBuildingToPlace(
      barn,
      planWith({ equipment: [grass] }),
      testFarmMap,
    );

    const plan = planWith({ buildings: [barn], equipment: [grass] });

    expect(check.fits).toBe(true);
    expect(getShownDays(plan, grass)).toEqual({ firstDay: 0, lastDay: 9 });
  });

  it("puts grass down before a later barn, and ends it on the order day with the cut as the cause (⏳)", () => {
    const barn = building("barn", { x: 10, y: 30 }, 10);
    const grass = grassOn(barnTile);
    const earlyEnd = findEarlyEnd(planWith({ buildings: [barn] }), grass);

    expect(isPainted(planWith({ buildings: [barn] }), barnTile)).toBe(true);
    expect(earlyEnd).toEqual({
      cause: { day: 10, reason: "cut", thing: barn, tile: barnTile },
      tiles: [barnTile],
    });
    const lines = describeEarlyEnds(
      [grass],
      earlyEnd === undefined ? [] : [earlyEnd],
      date,
    );

    expect(getTooltipText(lines.slice(1))).toBe("🏡 A Barn cuts the grass");
  });

  it("paints grass on the porch of a Cabin after its order day, and not on its solid tiles or on its order day (🚫)", () => {
    const plan = planWith({
      buildings: [building("cabin", { x: 10, y: 30 }, date)],
    });

    expect([
      isPainted(plan, porch, date + 1),
      isPainted(plan, barnTile, date + 1),
      isPainted(plan, porch, date),
    ]).toEqual([true, false, false]);
  });
});

// The Oak Table at 10, 20 covers x 10-11 and y 20-21.
describe("a starter and a holder", () => {
  const tableTile = { x: 10, y: 20 };
  const table = thing("oak_table", tableTile, 0);

  it("puts the starter in a table with a click, as before", () => {
    const plan = planWith({ equipment: [table] });
    const check = paint(cursorOn({ x: 11, y: 21 }), plan);

    expect(check.installableEquipment).toEqual([
      thing("grass_starter", tableTile, date, { slot: "held" }),
    ]);
  });

  it("paints grass under a table with a drag, and puts a starter in the table only where the grass is already", () => {
    const row = { x1: 12, x2: 8, y1: 20, y2: 20 };
    const under = paint(row, planWith({ equipment: [table] }));
    const onLawn = paint(
      row,
      planWith({ equipment: [table, grassOn(tableTile, 0)] }),
    );

    expect(under.installableEquipment.map(({ slot, x }) => [x, slot])).toEqual(
      [8, 9, 10, 11, 12].map((x) => [x, undefined]),
    );
    expect(
      onLawn.installableEquipment.filter(({ slot }) => slot === "held"),
    ).toEqual([thing("grass_starter", tableTile, date, { slot: "held" })]);
  });

  it("lets a table, a sign and the Item Pedestal hold a starter", () => {
    const starters = ["grass_starter", "blue_grass_starter"].map((id) =>
      thing(id, tableTile, date),
    );
    const holders = ["oak_table", "sign", "item_pedestal"].map((id) =>
      thing(id, tableTile, 0),
    );

    expect(
      holders.flatMap((holder) =>
        starters.map((starter) => canHold(holder, starter)),
      ),
    ).toEqual(Array.from({ length: 6 }, () => true));
    expect(starters.map((starter) => canBeHeld(starter, "held"))).toEqual([
      true,
      true,
    ]);
  });
});

describe("a right-click on grass", () => {
  it("takes the thing on the grass first, then the grass", () => {
    const grass = grassOn(tile, 0);
    const chest = thing("chest", tile, 0);
    const first = eraseOn(planWith({ equipment: [grass, chest] }), tile, date);
    const second = eraseOn(first.plan, tile, date);

    expect([first.taken, second.taken]).toEqual([[chest], [grass]]);
  });

  it("takes the grass before the rug under it", () => {
    const grass = grassOn(tile, 0);
    const rug = thing("wrapper", tile, 0);
    const first = eraseOn(planWith({ equipment: [rug, grass] }), tile, date);

    expect(first.taken).toEqual([grass]);
    expect(eraseOn(first.plan, tile, date).taken).toEqual([rug]);
  });

  it("takes the building before the grass on its porch", () => {
    const cabin = building("cabin", { x: 10, y: 30 }, 0);
    const porch = { x: 11, y: 32 };
    const erase = planRegionErase(
      planWith({ buildings: [cabin], equipment: [grassOn(porch, 1)] }),
      testFarmMap,
      cursorOn(porch),
      date,
    );

    expect([erase.erasedBuildings, erase.erasedItems]).toEqual([[cabin], []]);
  });
});

describe("grass and the fruit trees", () => {
  it("does not stop a fruit tree from growing, as a chest does", () => {
    const apple = treeOn("apple", tile, 0);
    const beside = { x: tile.x + 1, y: tile.y };
    const blockersWith = (other: IInstalledEquipment) =>
      getGrowthBlockersOn(
        {
          ...planWith({ crops: [apple], equipment: [other] }),
          farmMap: testFarmMap,
        },
        apple,
        date,
      );

    expect(blockersWith(grassOn(beside, 0))).toEqual([]);
    expect(blockersWith(thing("chest", beside, 0))).toEqual([beside]);
  });
});
