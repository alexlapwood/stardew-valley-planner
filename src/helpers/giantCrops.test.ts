import { planBush } from "../__helpers__/bushes";
import { sameItemImages } from "../__helpers__/itemImages";
import { makeTestFarmMapFile, testFarmMap } from "../__mocks__/testFarmMap";
import { byTile, cursorOn, drag, thing } from "../__mocks__/testHolders";
import { drawCallsOf } from "../__mocks__/testSprites";
import { giantCrops } from "../data/game/giantCrops.json";
import { readFarmData, toFarmFile, toSavedFarmData } from "../state/farmData";
import { checkBuildingToPlace } from "./buildingPlacement";
import type { IDragRegion } from "./dragPlacement";
import { decodeFarmMap } from "./farmMap";
import {
  checkGiantCropsToPlant,
  giantCropsForRegion,
} from "./giantCropPlacement";
import { checkCropsToPlant, type ICurrentItems } from "./itemPlacement";
import { getHandItems, previewItems } from "./itemPreview";
import { getThingTiles } from "./planThings";
import { planRegionErase } from "./regionErase";
import { getItemDraws } from "./renderItems";
import { findEarlyEnd, getShownDays, type IPlanThings } from "./shownDays";
import { getWateredSoilMap } from "./soilMaps";
import { createSpriteList } from "./sprites";
import { isTallSpriteFaded } from "./tallSprites";
import { getGrowthBlockersOn } from "./treeGrowth";
import { checkTreesToPlant } from "./treePlacement";

const date = 5;
const tile = { x: 20, y: 20 };
const corner = { x: 22, y: 22 };

function giantPumpkinOn(
  { x, y }: IFarmTile,
  datePlanted = date,
): IPlantedGiantCrop {
  return { datePlanted, giantCropId: "giant_pumpkin", type: "giantCrop", x, y };
}

function footprintOf({ x, y }: IFarmTile) {
  return [0, 1, 2].flatMap((dy) =>
    [0, 1, 2].map((dx) => ({ x: x + dx, y: y + dy })),
  );
}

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

function place(
  region: IDragRegion,
  plan: ICurrentItems,
  farmMap = testFarmMap,
  on = date,
) {
  return checkGiantCropsToPlant(
    giantCropsForRegion("giant_pumpkin", region, on),
    plan,
    farmMap,
  );
}

const isPlaced = (plan: ICurrentItems, on = date) =>
  place(cursorOn(tile), plan, testFarmMap, on).placed.length === 1;

describe("putting down a giant crop", () => {
  it("puts down 1 giant crop with a click, with the cursor tile as the top-left tile of its 3 × 3 footprint", () => {
    const check = place(cursorOn(tile), planWith());

    expect(check.placed).toEqual([giantPumpkinOn(tile)]);
    expect(check.refused).toEqual([]);
    expect(check.freeTiles).toEqual(footprintOf(tile));
    expect(check.blockedTiles).toEqual([]);
    expect(getThingTiles(giantPumpkinOn(tile))).toEqual(footprintOf(tile));
  });

  it("keeps the footprints of a drag apart, with no gap tile in a footprint", () => {
    const check = place(
      { x1: tile.x + 5, x2: tile.x, y1: tile.y, y2: tile.y },
      planWith(),
    );

    expect(check.placed).toEqual([
      giantPumpkinOn(tile),
      giantPumpkinOn({ x: tile.x + 3, y: tile.y }),
    ]);
    expect(check.gapTiles).toEqual([]);
  });

  it("refuses a giant crop when 1 tile of its footprint does not take a crop, and shows that tile red (🚫)", () => {
    const file = makeTestFarmMapFile();
    const row = file.farm.rules.planes[0][corner.y];
    const noSoil = "y";

    file.farm.rules.planes[0][corner.y] =
      row.slice(0, corner.x) + noSoil + row.slice(corner.x + 1);

    const check = place(
      cursorOn(tile),
      planWith(),
      decodeFarmMap("noSoil", file),
    );

    expect(check.placed).toEqual([]);
    expect(check.blockedTiles).toEqual([corner]);
    expect(check.freeTiles).toHaveLength(8);
  });

  it("refuses a giant crop on a bush of the farm map (🚫)", () => {
    const plan = planWith({ crops: [planBush("small", corner)] });

    expect(place(cursorOn(tile), plan).placed).toEqual([]);
  });
});

type TPutOn = (plan: ICurrentItems) => boolean;

function putOn(equipmentId: string): TPutOn {
  return (plan) => {
    const check = drag(equipmentId, cursorOn(corner), date, plan);

    return check.installableEquipment.length === 1;
  };
}

const plantOn: TPutOn = (plan) => {
  const crop = parsnipOn(corner, date);
  const { plantableCrops } = checkCropsToPlant([crop], plan, testFarmMap);

  return plantableCrops.length === 1;
};

function growOn(treeId: string): TPutOn {
  return (plan) => {
    const tree = treeOn(treeId, corner, date);
    const { plantableTrees } = checkTreesToPlant([tree], plan, testFarmMap);

    return plantableTrees.length === 1;
  };
}

describe("the things that do not share a tile with a giant crop", () => {
  it.each<[string, TFarmItem, TPutOn]>([
    ["a crop", parsnipOn(corner, date - 1), plantOn],
    ["grass", thing("grass_starter", corner, 0), putOn("grass_starter")],
    ["a floor", thing("flooring", corner, 0), putOn("flooring")],
    ["a chest", thing("chest", corner, 0), putOn("chest")],
    ["a rug", thing("wrapper", corner, 0), putOn("wrapper")],
    ["a wild tree", treeOn("oak_tree", corner, 0), growOn("oak_tree")],
    ["a fruit tree", treeOn("apple", corner, 0), growOn("apple")],
  ])(
    "refuses a giant crop on %s, and refuses the same thing on a giant crop (🚫)",
    (_, old, putNew) => {
      const plan = planWith(
        old.type === "equipment" ? { equipment: [old] } : { crops: [old] },
      );
      const giantPlan = planWith({ crops: [giantPumpkinOn(tile, 0)] });

      expect(isPlaced(plan)).toBe(false);
      expect(place(cursorOn(tile), plan).blockedTiles).toEqual([corner]);
      expect(putNew(giantPlan)).toBe(false);
      expect(putNew(planWith())).toBe(true);
    },
  );

  // The Barn at 20, 21 covers x 20-26 and y 21-24.
  it("refuses a giant crop on a building, and a building on a giant crop (🚫)", () => {
    const barn: IPlannedBuilding = {
      buildingId: "barn",
      datePlaced: 0,
      x: 20,
      y: 21,
    };

    expect(isPlaced(planWith({ buildings: [barn] }))).toBe(false);
    expect(
      checkBuildingToPlace(
        { ...barn, datePlaced: date + 1 },
        planWith({ crops: [giantPumpkinOn(tile)] }),
        testFarmMap,
      ).fits,
    ).toBe(false);
  });

  it("puts a giant crop down before a later crop on its tiles, and ends it on that day (⏳)", () => {
    const plan = planWith({ crops: [parsnipOn(corner, 9)] });

    expect(isPlaced(plan)).toBe(true);
    expect(findEarlyEnd(plan, giantPumpkinOn(tile))?.cause).toMatchObject({
      day: 9,
      reason: "tile",
      tile: corner,
    });
  });
});

const noSchedule = () => ({ matureDate: undefined, stageDates: [] });

function drawsOn(farmItems: IFarmCrops, on: number) {
  const { list, target } = createSpriteList("plan");
  const image = {} as CanvasImageSource;
  const draws = getItemDraws(
    target,
    sameItemImages(image),
    farmItems,
    on,
    noSchedule,
  );

  draws.forEach(({ draw }) => {
    draw();
  });

  return { calls: drawCallsOf(list).map((call) => call.slice(1)), draws };
}

const soilOn = (things: TFarmItem[], { x, y }: IFarmTile) =>
  getWateredSoilMap(byTile(things), date, testFarmMap)[x]?.[y];

describe("a giant crop over time", () => {
  const giant = giantPumpkinOn(tile);
  const plan = planWith({ crops: [giant] });

  it("stays in all the seasons and the years after it goes down, with no end", () => {
    const days = [0, 1, 2, 3, 4, 8].map((seasons) => date + seasons * 28);

    expect(getShownDays(plan, giant)).toEqual({
      firstDay: date,
      lastDay: undefined,
    });
    expect(days.map((on) => drawsOn(plan.currentCrops, on).calls)).toEqual(
      days.map(() => [drawsOn(plan.currentCrops, date).calls[0]]),
    );
    expect(drawsOn(plan.currentCrops, date - 1).draws).toEqual([]);
  });

  it("ends on the day of an erase", () => {
    const erased = { ...giant, dateDestroyed: date + 40 };

    expect(getShownDays(planWith({ crops: [erased] }), erased)).toEqual({
      firstDay: date,
      lastDay: date + 39,
    });
  });
});

describe("a right-click on a giant crop", () => {
  const giant = giantPumpkinOn(tile, 0);

  it.each(footprintOf(tile))(
    "takes the whole giant crop from its tile %o",
    (eraseTile) => {
      const erase = planRegionErase(
        planWith({ crops: [giant] }),
        testFarmMap,
        cursorOn(eraseTile),
        date,
      );

      expect(erase.erasedItems).toEqual([giant]);
      expect(erase.crops[tile.y][tile.x]).toEqual([
        { ...giant, dateDestroyed: date },
      ]);
    },
  );

  it("takes it out of the plan on its first day, and takes nothing beside it", () => {
    const plan = planWith({ crops: [giant] });
    const beside = cursorOn({ x: 23, y: 20 });
    const onFirstDay = planRegionErase(plan, testFarmMap, cursorOn(tile), 0);

    expect(onFirstDay.crops[tile.y][tile.x]).toEqual([]);
    expect(
      planRegionErase(plan, testFarmMap, beside, date).erasedItems,
    ).toEqual([]);
  });
});

describe("a giant crop and the fruit trees", () => {
  it("stops a fruit tree beside it from growing, as a resource clump", () => {
    const apple = treeOn("apple", { x: 23, y: 23 }, 0);
    const plan = {
      ...planWith({ crops: [apple, giantPumpkinOn(tile)] }),
      farmMap: testFarmMap,
    };

    expect(getGrowthBlockersOn(plan, apple, date)).toEqual([corner]);
    expect(getGrowthBlockersOn(plan, apple, date - 1)).toEqual([]);
  });
});

describe("drawing a giant crop", () => {
  const giant = giantPumpkinOn(tile);
  const { sortY, sprite } = giantCrops.giant_pumpkin;
  const [, , width, height] = sprite;

  it("draws its sprite 1 tile above its footprint, and sorts it on the bottom line of its footprint", () => {
    const { calls, draws } = drawsOn(byTile([giant]), date);

    expect(sortY).toBe(48);
    expect(calls).toEqual([
      [...sprite, tile.x * 16, tile.y * 16 - 16, width, height],
    ]);
    expect(draws.map(({ depth, layer }) => ({ depth, layer }))).toEqual([
      { depth: (tile.y + 3) * 16, layer: "item" },
    ]);
  });

  it("fades for a tile of the preview above its footprint, and not for a tile of its footprint", () => {
    const [draw] = drawsOn(byTile([giant]), date).draws;
    const isFadedBy = (at: IFarmTile) =>
      draw.tall !== undefined && isTallSpriteFaded(draw.tall, cursorOn(at));

    expect(isFadedBy({ x: 21, y: 19 })).toBe(true);
    expect(footprintOf(tile).some(isFadedBy)).toBe(false);
  });

  // The Sprinkler at 23, 21 waters 22, 21 in the footprint.
  it("draws no soil under it, also in the range of a sprinkler", () => {
    const sprinkler = thing("sprinkler", { x: 23, y: 21 }, 0);
    const watered = { x: 22, y: 21 };

    expect(soilOn([sprinkler], watered)).toBe(0);
    expect(soilOn([sprinkler, giant], watered)).toBeUndefined();
  });
});

describe("a giant crop in hand", () => {
  const selectedItem: ISelectedItem = {
    id: "giant_pumpkin",
    type: "giantCrop",
  };
  const previewOn = (plan: ICurrentItems) =>
    previewItems({
      currentItems: plan,
      date,
      farmMap: testFarmMap,
      region: cursorOn(tile),
      selectedItem,
    });

  it("shows the 9 tiles of its footprint, and goes with the crops in hand", () => {
    const preview = previewOn(planWith());

    expect(preview?.placed).toEqual([giantPumpkinOn(tile)]);
    expect(preview?.placedTiles).toEqual(footprintOf(tile));
    expect(getHandItems(preview).crops).toEqual(byTile([giantPumpkinOn(tile)]));
  });

  it("shows the tile of a later crop amber (⏳)", () => {
    const preview = previewOn(planWith({ crops: [parsnipOn(corner, 9)] }));

    expect(preview?.earlyEnds.map(({ tiles }) => tiles)).toEqual([[corner]]);
  });
});

describe("a giant crop in a plan file", () => {
  const plan = {
    buildings: [],
    crops: byTile<TPlantedItem>([giantPumpkinOn(tile, 2)]),
    date: 0,
    equipment: {},
    farm: "beach" as const,
    houseUpgrades: [],
    petBowlPaints: [],
  };

  it("keeps a giant crop on the top-left tile of its footprint", () => {
    const read = readFarmData(JSON.parse(toSavedFarmData(plan)));

    expect(read?.badItems).toEqual([]);
    expect(read?.data.crops).toEqual(plan.crops);
  });

  it.each([
    ["an unknown giant crop", { giantCropId: "giant_parsnip" }],
    ["the type of a crop", { type: "crop" }],
    ["no planting day", { datePlanted: "spring 1" }],
  ])("drops a giant crop cell with %s", (_, change) => {
    const cell = { ...giantPumpkinOn(tile, 2), ...change };
    const read = readFarmData({
      ...toFarmFile(plan),
      crops: { [tile.y]: { [tile.x]: [cell] } },
    });

    expect(read?.data.crops).toEqual({ [tile.y]: { [tile.x]: [] } });
    expect(read?.badItems).toEqual([
      { path: `crops[${tile.y}][${tile.x}][0]`, value: cell },
    ]);
  });
});
