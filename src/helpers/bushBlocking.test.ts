import { byTile, planBush } from "../__helpers__/bushes";
import { testFarmMap as farmMap } from "../__mocks__/testFarmMap";
import { checkBuildingOrder } from "./buildingOrders";
import { checkBuildingToPlace } from "./buildingPlacement";
import { checkEquipmentDrag } from "./equipmentPlacement";
import { checkGiantCropsToPlant } from "./giantCropPlacement";
import { checkCropsToPlant, type ICurrentItems } from "./itemPlacement";
import { previewItems } from "./itemPreview";
import { getJunimoAreaMap } from "./junimoArea";
import { toPlacedBuilding } from "./plannedBuildings";
import { getScarecrowMap, getWateredSoilMap } from "./soilMaps";
import { getTreeSchedule } from "./treeGrowth";
import { checkTreesToPlant } from "./treePlacement";

// The bush covers the tiles 20, 40 and 21, 40.
const bush = planBush("medium", { x: 20, y: 40 });
const bushTile = { x: 21, y: 40 };
const erasedOn = (dateDestroyed: number) => ({ ...bush, dateDestroyed });

function planWith(
  bushes: IPlantedBush[] = [bush],
  equipment: IInstalledEquipment[] = [],
): ICurrentItems {
  return {
    currentBuildings: [],
    currentCrops: byTile<TPlantedItem>(bushes),
    currentEquipment: byTile(equipment),
  };
}

function parsnip(date: number, { x, y } = bushTile): IPlantedCrop {
  return { cropId: "parsnip", datePlanted: date, type: "crop", x, y };
}

function equipment(
  equipmentId: string,
  skin: string,
  date: number,
  { x, y } = bushTile,
): IInstalledEquipment {
  return { dateInstalled: date, equipmentId, skin, type: "equipment", x, y };
}

function apple(date: number, { x, y } = bushTile): IPlantedTree {
  return { datePlanted: date, treeId: "apple", type: "tree", x, y };
}

const canPlantCrop = (crop: IPlantedCrop, bushes?: IPlantedBush[]) =>
  checkCropsToPlant([crop], planWith(bushes), farmMap).plantableCrops.length ===
  1;

const canPlantApple = (date: number, bushes?: IPlantedBush[]) =>
  checkTreesToPlant([apple(date)], planWith(bushes), farmMap).plantableTrees
    .length === 1;

// A barn at 20, 37 has its bottom row on the row of the bush.
const barnOn = (date: number): IPlannedBuilding => ({
  buildingId: "barn",
  datePlaced: date,
  x: 20,
  y: 37,
});

const barnRefusalOn = (date: number) =>
  checkBuildingOrder({
    buildingId: "barn",
    currentItems: planWith([erasedOn(12)]),
    date,
    farmMap,
    region: { x1: 20, x2: 20, y1: 37, y2: 37 },
  }).refusal;

const hasBushTiles = (tileMap: (number | undefined)[][]) =>
  [bush, bushTile].map(({ x, y }) => tileMap[x]?.[y] !== undefined);

describe("a bush of the farm map", () => {
  describe("crops", () => {
    it("takes no crop on its tiles, because the game cannot hoe them", () => {
      expect(canPlantCrop(parsnip(5))).toBe(false);
      expect(canPlantCrop(parsnip(0, { x: 20, y: 40 }))).toBe(false);
    });

    it("takes a crop on the rows above it, which only its sprite covers", () => {
      expect(canPlantCrop(parsnip(5, { x: 21, y: 39 }))).toBe(true);
    });

    it("takes a crop from the day of the erase that ends it, and not before it", () => {
      const erased = [erasedOn(10)];

      expect(canPlantCrop(parsnip(9), erased)).toBe(false);
      expect(canPlantCrop(parsnip(10), erased)).toBe(true);
      expect(canPlantCrop(parsnip(30), erased)).toBe(true);
    });
  });

  describe("items and floors", () => {
    it.each([
      ["an item", "scarecrow", "scarecrow"],
      ["a sprinkler", "sprinkler", "iridium_sprinkler"],
      ["a fence", "fence", "wood_fence"],
      ["a floor", "flooring", "wood_floor"],
    ])("takes %s only from the day of the erase", (_, equipmentId, skin) => {
      const canInstall = (date: number, bushes?: IPlantedBush[]) =>
        checkEquipmentDrag(
          [equipment(equipmentId, skin, date)],
          planWith(bushes),
          farmMap,
        ).installableEquipment.length === 1;

      expect(canInstall(5)).toBe(false);
      expect(canInstall(9, [erasedOn(10)])).toBe(false);
      expect(canInstall(10, [erasedOn(10)])).toBe(true);
    });
  });

  describe("trees", () => {
    it("takes no sapling on its tiles until the day of the erase", () => {
      expect(canPlantApple(5)).toBe(false);
      expect(canPlantApple(9, [erasedOn(10)])).toBe(false);
      expect(canPlantApple(10, [erasedOn(10)])).toBe(true);
    });

    it("stops a fruit tree beside it from growing until it is erased (FruitTree.IsGrowthBlocked)", () => {
      const tree = apple(0, { x: 22, y: 41 });
      const schedule = (bushes: IPlantedBush[]) =>
        getTreeSchedule({ ...planWith(bushes), farmMap }, tree);

      expect(schedule([bush]).matureDate).toBeUndefined();
      expect(schedule([erasedOn(30)]).matureDate).toBe(30 + 28);
    });
  });

  describe("buildings", () => {
    it("blocks the tiles of a building on it, as a thing in the way", () => {
      const check = checkBuildingToPlace(barnOn(5), planWith(), farmMap);

      expect(check.fits).toBe(false);
      expect(check.blockedTiles).toEqual([
        { x: 20, y: 40 },
        { x: 21, y: 40 },
      ]);
      expect(check.blocker).toEqual({ type: "thing" });
    });

    it("lets a building go on its tiles from the day of the erase", () => {
      expect(barnRefusalOn(11)).toEqual({
        blocker: { type: "thing" },
        type: "tile",
      });
      expect(barnRefusalOn(12)).toBeUndefined();
    });

    it("blocks the tile below the door, because the player cannot walk through a bush (Bush.isPassable)", () => {
      // A barn at 20, 36 has the tile below its door at 21, 40.
      const barn: IPlannedBuilding = {
        buildingId: "barn",
        datePlaced: 5,
        x: 20,
        y: 36,
      };

      expect(checkBuildingToPlace(barn, planWith(), farmMap)).toMatchObject({
        blockedTiles: [bushTile],
        blocker: { type: "door" },
        fits: false,
      });
      expect(
        checkBuildingToPlace(barn, planWith([erasedOn(5)]), farmMap).fits,
      ).toBe(true);
    });
  });

  describe("refusal", () => {
    // The small bush at 25, 40 is not destroyable, and the medium bush ends on
    // day 10.
    const fixedBush = planBush(
      "small",
      { x: 25, y: 40 },
      { destroyable: false },
    );
    const fixedTile = { x: 25, y: 40 };
    const plan = planWith([erasedOn(10), fixedBush]);

    type TCanPlace = (tile: IFarmTile, date: number) => boolean;

    const canInstall =
      (id: string): TCanPlace =>
      (tile, date) =>
        checkEquipmentDrag([equipment(id, id, date, tile)], plan, farmMap)
          .installableEquipment.length === 1;
    const canPlantTree =
      (treeId: string): TCanPlace =>
      (tile, date) =>
        checkTreesToPlant([{ ...apple(date, tile), treeId }], plan, farmMap)
          .plantableTrees.length === 1;
    const canPlantGiantCrop: TCanPlace = ({ x, y }, date) =>
      checkGiantCropsToPlant(
        [
          {
            datePlanted: date,
            giantCropId: "giant_pumpkin",
            type: "giantCrop",
            x,
            y,
          },
        ],
        plan,
        farmMap,
      ).placed.length === 1;
    const canPlantSeed: TCanPlace = (tile, date) =>
      checkCropsToPlant([parsnip(date, tile)], plan, farmMap).plantableCrops
        .length === 1;
    const placements: [string, TCanPlace][] = [
      ["a seed", canPlantSeed],
      ["a giant crop", canPlantGiantCrop],
      ["a fruit sapling", canPlantTree("apple")],
      ["a wild tree seed", canPlantTree("oak_tree")],
      ["grass", canInstall("grass_starter")],
      ["a piece of furniture", canInstall("oak_chair")],
      ["a chest", canInstall("chest")],
    ];

    it.each(placements)(
      "refuses %s on a bush that the game cannot cut, on every day",
      (_, canPlace) => {
        expect([canPlace(fixedTile, 0), canPlace(fixedTile, 400)]).toEqual([
          false,
          false,
        ]);
      },
    );

    it.each(placements)(
      "refuses %s on a destroyable bush until the day of the erase that ends it",
      (_, canPlace) => {
        expect([canPlace(bushTile, 9), canPlace(bushTile, 10)]).toEqual([
          false,
          true,
        ]);
      },
    );

    it("refuses the tiles of a building on a bush that the game cannot cut, also after the erase of the other bush", () => {
      const check = checkBuildingToPlace(barnOn(12), plan, farmMap);

      expect(check.fits).toBe(false);
      expect(check.blockedTiles).toEqual([fixedTile]);
      expect(check.blocker).toEqual({ type: "thing" });
    });

    it("shows the tiles of the bushes red in the preview of a drag, with no early end for the things on the other tiles", () => {
      const preview = previewItems({
        currentItems: planWith([bush, fixedBush]),
        date: 5,
        farmMap,
        region: { x1: 19, x2: 25, y1: 40, y2: 40 },
        selectedItem: { id: "parsnip", type: "crop" },
      });

      expect(preview?.refusedTiles.map(({ x, y }) => ({ x, y }))).toEqual([
        { x: 20, y: 40 },
        { x: 21, y: 40 },
        fixedTile,
      ]);
      expect(preview?.placedTiles).toHaveLength(4);
      expect(preview?.earlyEnds).toEqual([]);
    });
  });

  describe("crop areas and watered soil", () => {
    const erased = byTile<TFarmItem>([erasedOn(10)]);

    it("leaves its tiles out of the area of a scarecrow while it is there", () => {
      const scarecrow = equipment("scarecrow", "scarecrow", 0, {
        x: 21,
        y: 44,
      });
      const areaOn = (date: number) =>
        getScarecrowMap(
          byTile<TFarmItem>([erasedOn(10), scarecrow]),
          date,
          farmMap,
        );

      expect(hasBushTiles(areaOn(9))).toEqual([false, false]);
      expect(hasBushTiles(areaOn(10))).toEqual([true, true]);
    });

    it("leaves its tiles out of the area of a Junimo hut while it is there", () => {
      const hut = toPlacedBuilding({ buildingId: "junimo_hut", x: 20, y: 42 });
      const areaOn = (date: number) =>
        getJunimoAreaMap([hut], farmMap, date, [], erased);

      expect(hasBushTiles(areaOn(9))).toEqual([false, false]);
      expect(hasBushTiles(areaOn(10))).toEqual([true, true]);
    });

    it("does not water its tiles while it is there", () => {
      const sprinkler = equipment("sprinkler", "iridium_sprinkler", 0, {
        x: 21,
        y: 42,
      });
      const soilOn = (date: number) =>
        getWateredSoilMap(
          byTile<TFarmItem>([erasedOn(10), sprinkler]),
          date,
          farmMap,
        );

      expect(hasBushTiles(soilOn(9))).toEqual([false, false]);
      expect(hasBushTiles(soilOn(10))).toEqual([true, true]);
    });
  });
});
