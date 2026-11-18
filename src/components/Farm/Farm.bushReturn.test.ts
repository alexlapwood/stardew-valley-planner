import { planBush } from "../../__helpers__/bushes";
import { testFarmMap } from "../../__mocks__/testFarmMap";
import type { ICurrentItems } from "../../helpers/itemPlacement";
import { getShownDays } from "../../helpers/shownDays";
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
import { applyItem } from "./Farm.edit";
import { eraseRegion } from "./Farm.erase";
import { getPlanNotice } from "./Farm.notice";
import type { IRegion } from "./Farm.region";

// The medium bush covers 10, 20 and 11, 20, and the small bush 15, 20.
const farmMap: IFarmMap = {
  ...testFarmMap,
  bushes: [
    { destroyable: true, size: "medium", x: 10, y: 20 },
    { destroyable: true, size: "small", x: 15, y: 20 },
  ],
};

const medium = planBush("medium", { x: 10, y: 20 });
const small = planBush("small", { x: 15, y: 20 });
const bushItem: ISelectedItem = { id: "bush", type: "bush" };
const shownDay = 15;

const cursorOn = (x: number): IRegion => ({ x1: x, x2: x, y1: 20, y2: 20 });

function parsnip(
  datePlanted: number,
  dateDestroyed?: number,
  x = 11,
): IPlantedCrop {
  return {
    cropId: "parsnip",
    datePlanted,
    ...(dateDestroyed === undefined ? {} : { dateDestroyed }),
    type: "crop",
    x,
    y: 20,
  };
}

// A barn at 10, 16 needs 11, 20, the tile below its door.
const barnOn = (datePlaced: number): IPlannedBuilding => ({
  buildingId: "barn",
  datePlaced,
  x: 10,
  y: 16,
});

function currentItems(): ICurrentItems {
  return {
    currentBuildings: buildings(),
    currentCrops: crops(),
    currentEquipment: equipment(),
    currentHouseColorPaints: houseColorPaints(),
    currentHouseUpgrades: houseUpgrades(),
  };
}

function putBack(region: IRegion, date = shownDay) {
  applyItem(bushItem, region, { date, farmMap, pickRandom: () => 0 });
}

function noticeLines(region: IRegion) {
  return getPlanNotice({
    currentItems: currentItems(),
    date: shownDay,
    farmMap,
    highlightedRegion: region,
    selectedItem: bushItem,
  })?.lines.map((line) => getTooltipText([line]));
}

const bushesOn = (x: number) => crops()[20]?.[x];

beforeEach(() => {
  setBuildings([]);
  setCrops({ 20: { 15: [small] } });
  setEquipment({});
  setHouseColorPaints([]);
  setHouseUpgrades([]);
});

describe("applyItem with the Bush row", () => {
  it("puts back a bush that an erase took out on day 0, in the plan from day 0", () => {
    putBack(cursorOn(11));

    expect(bushesOn(10)).toEqual([medium]);
    expect(bushesOn(15)).toEqual([small]);
  });

  it("puts back a bush that an erase ended on a later day as a new bush with no end", () => {
    const ended = { ...medium, dateDestroyed: 10 };
    setCrops({ 20: { 10: [ended], 15: [small] } });

    putBack(cursorOn(10));

    expect(bushesOn(10)).toEqual([medium]);
    expect(bushesOn(10)?.[0]).not.toBe(ended);
  });

  it.each([
    ["a thing on its tiles on day 0", [parsnip(0)], []],
    ["a thing on its tiles on the day shown", [parsnip(shownDay)], []],
    ["a thing on its tiles on a day between", [parsnip(5, 8)], []],
    ["a barn that needs a tile below its door", [], [barnOn(12)]],
  ])(
    "refuses the bush for %s, keeps the plan, and shows no notice",
    (_, more, barns) => {
      setCrops({ 20: { 11: more, 15: [small] } });
      setBuildings(barns);
      const before = crops();

      putBack(cursorOn(10));

      expect(crops()).toBe(before);
      expect(noticeLines(cursorOn(10))).toBeUndefined();
    },
  );

  it("puts back the bush when a thing comes on its tiles only after the day shown, and the bush ends on that day, with the thing as the cause (⏳)", () => {
    setCrops({ 20: { 11: [parsnip(20)], 15: [small] } });

    expect(noticeLines(cursorOn(10))).toEqual([
      "🌿 Ends on Sp 21",
      "🌱 A Parsnip is here",
    ]);

    putBack(cursorOn(10));

    const [bush] = bushesOn(10) ?? [];
    const plan = { ...currentItems(), farmMap };

    expect(bush).toEqual(medium);
    expect(
      bush === undefined ? undefined : getShownDays(plan, bush),
    ).toMatchObject({ firstDay: 0, lastDay: 19 });
  });

  it("puts back only the bushes of a drag that are not red", () => {
    setCrops({ 20: { 11: [parsnip(0)] } });
    const before = crops();

    putBack({ x1: 16, x2: 8, y1: 20, y2: 20 });

    expect(bushesOn(15)).toEqual([small]);
    expect(bushesOn(10)).toBeUndefined();
    expect(bushesOn(11)).toBe(before[20][11]);
  });

  it("puts nothing down for a click off the missing bushes, and shows no notice", () => {
    const before = crops();

    putBack(cursorOn(5));
    putBack(cursorOn(15));

    expect(crops()).toBe(before);
    expect(noticeLines(cursorOn(5))).toBeUndefined();
  });

  it("keeps the end of a put-back bush when an erase takes out the later path that ended it", () => {
    const path: IInstalledEquipment = {
      dateInstalled: 20,
      equipmentId: "flooring",
      skin: "gravel_path",
      type: "equipment",
      x: 11,
      y: 20,
    };
    setEquipment({ 20: { 11: [path] } });

    putBack(cursorOn(10));

    expect(bushesOn(10)).toEqual([medium]);

    eraseRegion(cursorOn(11), { date: 20, farmMap }, currentItems());

    expect(equipment()).toEqual({ 20: { 11: [] } });
    expect(bushesOn(10)).toEqual([{ ...medium, dateDestroyed: 20 }]);
  });

  it("puts nothing down on a bush that an erase ends after the day shown", () => {
    setCrops({ 20: { 10: [{ ...medium, dateDestroyed: 20 }], 15: [small] } });
    const before = crops();

    putBack(cursorOn(10));

    expect(crops()).toBe(before);
  });
});
