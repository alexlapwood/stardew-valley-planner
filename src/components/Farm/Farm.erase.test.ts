import { makeTestFarmMapFile } from "../../__mocks__/testFarmMap";
import { decodeFarmMap } from "../../helpers/farmMap";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { planRegionErase } from "../../helpers/regionErase";
import {
  buildings,
  crops,
  cutBushes,
  equipment,
  houseColorPaints,
  houseUpgrades,
  setBuildings,
  setCrops,
  setCutBushes,
  setEquipment,
  setHouseColorPaints,
  setHouseUpgrades,
} from "../../state/farm";
import { pickAxe } from "./Farm.drag";
import { eraseRegion } from "./Farm.erase";
import { getPlanNotice } from "./Farm.preview";

// The medium bush covers 10, 20 and 11, 20.
const medium: IFarmBush = { destroyable: true, size: "medium", x: 10, y: 20 };
const fixedSmall: IFarmBush = {
  destroyable: false,
  size: "small",
  x: 15,
  y: 20,
};

const file = makeTestFarmMapFile();
file.farm.bushes = [medium, fixedSmall];
const farmMap = decodeFarmMap("bushes", file);

function parsnip(x: number, y: number, datePlanted: number): IPlantedCrop {
  return { cropId: "parsnip", datePlanted, type: "crop", x, y };
}

function installed(
  equipmentId: string,
  skin: string,
  { x, y }: IFarmTile,
): IInstalledEquipment {
  return { dateInstalled: 0, equipmentId, skin, type: "equipment", x, y };
}

const floorOn = (tile: IFarmTile) => installed("flooring", "wood_floor", tile);
const sprinklerOn = (tile: IFarmTile) =>
  installed("sprinkler", "sprinkler", tile);

function onTile<T extends IFarmTile>(...things: T[]): IFarmItems<T[]> {
  const [{ x, y }] = things;

  return { [y]: { [x]: things } };
}

function currentItems(): ICurrentItems {
  return {
    currentBuildings: buildings(),
    currentCrops: crops(),
    currentCutBushes: cutBushes(),
    currentEquipment: equipment(),
    currentHouseColorPaints: houseColorPaints(),
    currentHouseUpgrades: houseUpgrades(),
  };
}

const region = (x1: number, x2: number, y1: number, y2: number) => ({
  x1,
  x2,
  y1,
  y2,
});

function erase(highlightedRegion: ReturnType<typeof region>, date: number) {
  eraseRegion(highlightedRegion, { date, farmMap }, currentItems());
}

beforeEach(() => {
  setBuildings([]);
  setCrops({});
  setCutBushes([]);
  setEquipment({});
  setHouseColorPaints([]);
  setHouseUpgrades([]);
});

const ended = <T extends TFarmItem>(farmItem: T): T => ({
  ...farmItem,
  dateDestroyed: 5,
});

describe("eraseRegion with 2 layers on a tile", () => {
  const tile = { x: 30, y: 32 };
  const onTheTile = region(tile.x, tile.x, tile.y, tile.y);

  it("takes the item on a floor with the first right-click, and the floor with the second", () => {
    const floor = floorOn(tile);
    const sprinkler = sprinklerOn(tile);
    setEquipment(onTile(floor, sprinkler));

    erase(onTheTile, 5);

    expect(equipment()).toEqual(onTile(floor, ended(sprinkler)));

    erase(onTheTile, 5);

    expect(equipment()).toEqual(onTile(ended(floor), ended(sprinkler)));
  });

  it("takes the barn on a floor with the first right-click, and the floor under it with the second", () => {
    const barn: IPlannedBuilding = {
      buildingId: "barn",
      datePlaced: 0,
      x: 29,
      y: 30,
    };
    const floor = floorOn(tile);
    setBuildings([barn]);
    setEquipment(onTile(floor));

    erase(onTheTile, 5);

    expect(buildings()).toEqual([{ ...barn, dateDestroyed: 5 }]);
    expect(equipment()).toEqual(onTile(floor));

    erase(onTheTile, 5);

    expect(equipment()).toEqual(onTile(ended(floor)));
  });

  it("takes a sprinkler on the open corner of a Cabin and leaves the Cabin, which the second right-click takes", () => {
    // The Cabin at 30, 30 takes items on its corner at 30, 32.
    const cabin: IPlannedBuilding = {
      buildingId: "cabin",
      datePlaced: 0,
      x: 30,
      y: 30,
    };
    const sprinkler = sprinklerOn(tile);
    setBuildings([cabin]);
    setEquipment(onTile(sprinkler));

    erase(onTheTile, 5);

    expect(equipment()).toEqual(onTile(ended(sprinkler)));
    expect(buildings()).toEqual([cabin]);

    erase(onTheTile, 5);

    expect(buildings()).toEqual([{ ...cabin, dateDestroyed: 5 }]);
  });
});

describe("eraseRegion on the farmhouse", () => {
  // The farmhouse of the test farm covers x 59-67 and y 12-16.
  const onHouse = region(62, 62, 14, 14);
  const kitchen = { datePlaced: 0, level: 1 };
  const housePaint: IPlannedColorPaint = {
    colors: { Roof: { hue: 120, lightness: -12, saturation: 60 } },
    datePainted: 8,
  };

  it("takes the paint out of the plan with the Nursery that it needs, so that a later Nursery does not show it", () => {
    setHouseUpgrades([kitchen, { datePlaced: 5, level: 2 }]);
    setHouseColorPaints([housePaint]);

    erase(onHouse, 5);

    expect(houseUpgrades()).toEqual([kitchen]);
    expect(houseColorPaints()).toEqual([]);
  });

  it("keeps the paint when the erase takes back no level", () => {
    const paints = [housePaint];
    setHouseUpgrades([kitchen, { datePlaced: 5, level: 2 }]);
    setHouseColorPaints(paints);

    erase(onHouse, 9);

    expect(houseColorPaints()).toBe(paints);
  });

  it("takes the item on the porch on the date of an upgrade, and the upgrade with the second right-click", () => {
    const onPorch = region(60, 60, 15, 15);
    const nursery = { datePlaced: 5, level: 2 };
    const sprinkler = sprinklerOn({ x: 60, y: 15 });
    setHouseUpgrades([kitchen, nursery]);
    setEquipment(onTile(sprinkler));

    erase(onPorch, 5);

    expect(equipment()).toEqual(onTile(ended(sprinkler)));
    expect(houseUpgrades()).toEqual([kitchen, nursery]);

    erase(onPorch, 5);

    expect(houseUpgrades()).toEqual([kitchen]);
  });

  it("takes a floor under the house on a day with no upgrade, because the erase cannot change the house on that day", () => {
    const floor = floorOn({ x: 62, y: 14 });
    setHouseUpgrades([kitchen]);
    setEquipment(onTile(floor));

    erase(onHouse, 5);

    expect(equipment()).toEqual(onTile(ended(floor)));
    expect(houseUpgrades()).toEqual([kitchen]);
  });
});

describe("eraseRegion with the bushes of the farm map", () => {
  it("cuts a destroyable bush and erases the crops of the same drag in one action", () => {
    setCrops({ 18: { 9: [parsnip(9, 18, 9)] } });

    erase(region(9, 10, 18, 20), 10);

    expect(cutBushes()).toEqual([{ dateCut: 10, x: 10, y: 20 }]);
    expect(crops()[18][9][0].dateDestroyed).toBe(10);
  });

  it("gives the bush back with an erase on the date of its cut, and takes the crop planted there on that date out of the plan", () => {
    setCutBushes([{ dateCut: 10, x: 10, y: 20 }]);
    setCrops({ 20: { 11: [parsnip(11, 20, 10)] } });

    erase(region(11, 11, 20, 20), 10);

    expect(cutBushes()).toEqual([]);
    expect(crops()[20][11]).toEqual([]);
  });

  it("moves a later cut to the earlier date of the erase, and shows it as a cut", () => {
    const summer1 = 28;
    const spring5 = 4;
    const highlightedRegion = region(11, 11, 20, 20);
    setCutBushes([{ dateCut: summer1, x: 10, y: 20 }]);

    expect(
      planRegionErase(currentItems(), farmMap, highlightedRegion, spring5)
        .bushes,
    ).toEqual({
      backTiles: [],
      cutBushes: [{ dateCut: spring5, x: 10, y: 20 }],
      cutTiles: [
        { x: 10, y: 20 },
        { x: 11, y: 20 },
      ],
    });

    erase(highlightedRegion, spring5);

    expect(cutBushes()).toEqual([{ dateCut: spring5, x: 10, y: 20 }]);
  });

  it("leaves a bush that the game cannot cut, and shows no notice for it", () => {
    const before = cutBushes();
    const highlightedRegion = region(15, 15, 20, 20);

    erase(highlightedRegion, 10);

    expect(cutBushes()).toBe(before);
    expect(
      getPlanNotice({
        currentItems: currentItems(),
        date: 10,
        farmMap,
        highlightedRegion,
        selectedItem: pickAxe,
      }),
    ).toBeUndefined();
  });
});
