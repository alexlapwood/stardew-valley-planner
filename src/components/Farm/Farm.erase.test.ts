import { planBush } from "../../__helpers__/bushes";
import { testFarmMap as farmMap } from "../../__mocks__/testFarmMap";
import { byTile, thing } from "../../__mocks__/testHolders";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { getEraseMarks, previewErase } from "../../helpers/renderErase";
import { getTooltipText } from "../../helpers/tooltip";
import {
  buildings,
  crops,
  equipment,
  houseColorPaints,
  houseUpgrades,
  setBuildings,
  setCrops,
  setEquipment,
  setHouseColorPaints,
  setHouseUpgrades,
} from "../../state/farm";
import { pickAxe } from "./Farm.drag";
import { eraseRegion } from "./Farm.erase";
import { getPlanNotice } from "./Farm.notice";

// The medium bush covers 10, 20 and 11, 20.
const medium = planBush("medium", { x: 10, y: 20 });
const fixedSmall = planBush("small", { x: 15, y: 20 }, { destroyable: false });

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

const onDay10 = <T extends IInstalledEquipment>(thing: T): T => ({
  ...thing,
  dateInstalled: 10,
});

describe("eraseRegion on a thing that ended other things", () => {
  // The barn at 10, 30 covers x 10-16 and y 30-33, and keeps the floors.
  const tile = { x: 12, y: 31 };
  const onTheTile = region(tile.x, tile.x, tile.y, tile.y);

  it("takes out the grass that the barn cut on its day, with the barn, and keeps the floor that the barn kept", () => {
    const grass = onDay10(installed("grass_starter", "grass_starter", tile));
    const floor = onDay10(floorOn(tile));
    setBuildings([{ buildingId: "barn", datePlaced: 10, x: 10, y: 30 }]);
    setEquipment(onTile(grass, floor));

    erase(onTheTile, 10);

    expect(buildings()).toEqual([]);
    expect(equipment()).toEqual(onTile(floor));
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

const treeAt = (
  treeId: string,
  x: number,
  y: number,
  datePlanted: number,
): IPlantedTree => ({ datePlanted, treeId, type: "tree", x, y });

const tapperAt = (y: number) =>
  thing("tapper", { x: 10, y }, 12, { slot: "tapper" });

// On a row, the oak A at x 8 keeps the maple B at x 9 small, so the oak C at
// x 10 grows on its first day, and takes the tapper of day 12 (Sp 13). The
// rows 20 and 22 are 2 tiles apart, so each row grows by itself.
const chainOn = (y: number) => [
  treeAt("oak_tree", 8, y, 0),
  treeAt("maple_tree", 9, y, 2),
  treeAt("oak_tree", 10, y, 5),
];

function noticeLinesOn(highlightedRegion: ReturnType<typeof region>, date = 3) {
  return getPlanNotice({
    currentItems: currentItems(),
    date,
    farmMap,
    highlightedRegion,
    selectedItem: pickAxe,
  })?.lines.map((line) => getTooltipText([line]));
}

function eraseMarksOn(highlightedRegion: ReturnType<typeof region>, date = 3) {
  const preview = previewErase(
    currentItems(),
    farmMap,
    date,
    highlightedRegion,
    pickAxe,
  );

  return (preview === undefined ? [] : getEraseMarks(preview)).map(
    ({ colour, tile }) => `${colour} ${tile.x},${tile.y}`,
  );
}

describe("eraseRegion on a wild tree that keeps the tree of a tapper full-grown", () => {
  const onA = region(8, 8, 20, 20);

  beforeEach(() => {
    setCrops(byTile(chainOn(20)));
    setEquipment(byTile([tapperAt(20)]));
  });

  it("warns on hover that the tapper is removed because its tree stays small, with an amber tile on the tree", () => {
    expect(noticeLinesOn(onA)).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree stays small",
    ]);
    expect(eraseMarksOn(onA)).toEqual(["red 8,20", "amber 10,20"]);
  });

  it("takes the oak, and takes the tapper out of the plan", () => {
    erase(onA, 3);

    expect(crops()[20][8]).toEqual([
      { ...treeAt("oak_tree", 8, 20, 0), dateDestroyed: 3 },
    ]);
    expect(equipment()).toEqual({ 20: { 10: [] } });
  });

  it("gives no notice and no amber tile on a day after the tapper, and keeps the tapper", () => {
    const before = equipment();

    expect(noticeLinesOn(onA, 13)).toBeUndefined();
    expect(eraseMarksOn(onA, 13)).toEqual(["red 8,20"]);

    erase(onA, 13);

    expect(equipment()).toBe(before);
  });
});

describe("an erase drag over the wild trees that keep the trees of 2 tappers full-grown", () => {
  const overBothRows = region(8, 8, 20, 22);
  const parsnipOn21 = parsnip(8, 21, 0);

  beforeEach(() => {
    setCrops(byTile([...chainOn(20), parsnipOn21, ...chainOn(22)]));
    setEquipment(byTile([tapperAt(20), tapperAt(22)]));
  });

  it('counts the 2 tappers that are removed in the notice as "tappers", with an amber tile on each tree', () => {
    expect(noticeLinesOn(overBothRows)).toEqual([
      "🗑️ 2 tappers are removed",
      "🌳 Their trees stay small · 2 Tapper",
    ]);
    expect(eraseMarksOn(overBothRows)).toEqual([
      "red 8,20",
      "red 8,21",
      "red 8,22",
      "amber 10,20",
      "amber 10,22",
    ]);
  });

  it("takes the 2 oaks and the parsnip, and takes the 2 tappers out of the plan", () => {
    erase(overBothRows, 3);

    expect([20, 21, 22].map((y) => crops()[y][8][0].dateDestroyed)).toEqual([
      3, 3, 3,
    ]);
    expect(equipment()).toEqual({ 20: { 10: [] }, 22: { 10: [] } });
  });
});

// The oak C of a row is full-grown from day 5, and its tapper starts on day
// 12, so on day 8 the oak is the top of its tile.
describe("eraseRegion on the tree of a tapper before the day of the tapper", () => {
  const onC = region(10, 10, 20, 20);

  beforeEach(() => {
    setCrops(byTile(chainOn(20)));
    setEquipment(byTile([tapperAt(20)]));
  });

  it("warns on hover that the tapper is removed because its tree goes, with an amber tile on the tree", () => {
    expect(noticeLinesOn(onC, 8)).toEqual([
      "🗑️ A Tapper is removed",
      "🌳 Its tree goes",
    ]);
    expect(eraseMarksOn(onC, 8)).toEqual(["amber 10,20"]);
  });

  it("ends the oak, and takes the tapper out of the plan", () => {
    erase(onC, 8);

    expect(crops()[20][10]).toEqual([
      { ...treeAt("oak_tree", 10, 20, 5), dateDestroyed: 8 },
    ]);
    expect(equipment()).toEqual({ 20: { 10: [] } });
  });

  it("gives no notice and no amber tile on a day after the tapper, and takes the tapper and not the oak", () => {
    expect(noticeLinesOn(onC, 13)).toBeUndefined();
    expect(eraseMarksOn(onC, 13)).toEqual(["red 10,20"]);

    erase(onC, 13);

    expect(crops()[20][10]).toEqual([treeAt("oak_tree", 10, 20, 5)]);
    expect(equipment()).toEqual({
      20: { 10: [{ ...tapperAt(20), dateDestroyed: 13 }] },
    });
  });
});

describe("an erase drag over the trees of 2 tappers before the day of the tappers", () => {
  const overBothTrees = region(10, 10, 20, 22);

  beforeEach(() => {
    setCrops(byTile([...chainOn(20), ...chainOn(22)]));
    setEquipment(byTile([tapperAt(20), tapperAt(22)]));
  });

  it('counts the 2 tappers that are removed as "tappers", because their trees go, with an amber tile on each tree', () => {
    expect(noticeLinesOn(overBothTrees, 8)).toEqual([
      "🗑️ 2 tappers are removed",
      "🌳 Their trees go · 2 Tapper",
    ]);
    expect(eraseMarksOn(overBothTrees, 8)).toEqual([
      "grey 10,21",
      "amber 10,20",
      "amber 10,22",
    ]);
  });

  it("ends the 2 oaks, and takes the 2 tappers out of the plan", () => {
    erase(overBothTrees, 8);

    expect([20, 22].map((y) => crops()[y][10][0].dateDestroyed)).toEqual([
      8, 8,
    ]);
    expect(equipment()).toEqual({ 20: { 10: [] }, 22: { 10: [] } });
  });
});

const bushesOn = (x: number) => crops()[20][x];

describe("eraseRegion with the bushes of the farm map", () => {
  beforeEach(() => {
    setCrops({ 20: { 10: [medium], 15: [fixedSmall] } });
  });

  it("ends a destroyable bush and erases the crops of the same drag in one action", () => {
    setCrops({ ...crops(), 18: { 9: [parsnip(9, 18, 9)] } });

    erase(region(9, 10, 18, 20), 10);

    expect(bushesOn(10)).toEqual([{ ...medium, dateDestroyed: 10 }]);
    expect(crops()[18][9][0].dateDestroyed).toBe(10);
  });

  it("takes the bush out of the plan with an erase on day 0", () => {
    erase(region(11, 11, 20, 20), 0);

    expect(bushesOn(10)).toEqual([]);
    expect(bushesOn(15)).toEqual([fixedSmall]);
  });

  it.each([10, 15])(
    "does not bring the bush back with a 2nd erase on day %i, on or after its end",
    (date) => {
      const onBush = region(10, 10, 20, 20);

      erase(onBush, 10);
      const ended = crops();
      erase(onBush, date);

      expect(bushesOn(10)).toEqual([{ ...medium, dateDestroyed: 10 }]);
      expect(crops()).toBe(ended);
    },
  );

  it("takes the crop that was planted on the tile of the bush on the day of its end, and keeps the bush ended", () => {
    const ended = { ...medium, dateDestroyed: 10 };
    setCrops({ 20: { 10: [ended], 11: [parsnip(11, 20, 10)] } });

    erase(region(11, 11, 20, 20), 10);

    expect(bushesOn(10)).toEqual([ended]);
    expect(crops()[20][11]).toEqual([]);
  });

  it("moves a later end to the earlier day of the erase", () => {
    const summer1 = 28;
    const spring5 = 4;
    setCrops({ 20: { 10: [{ ...medium, dateDestroyed: summer1 }] } });

    erase(region(11, 11, 20, 20), spring5);

    expect(bushesOn(10)).toEqual([{ ...medium, dateDestroyed: spring5 }]);
  });

  it("leaves a bush that the game cannot cut, and shows no notice for it", () => {
    const before = crops();
    const highlightedRegion = region(15, 15, 20, 20);

    erase(highlightedRegion, 10);

    expect(crops()).toBe(before);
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
