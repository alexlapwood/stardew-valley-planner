import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  getErasableSpots,
  planFixedErase,
  type TFixedSpot,
} from "./fixedBuildingErase";
import type { ICurrentItems } from "./itemPlacement";

const spring = 0;

const onHouse: ReadonlySet<TFixedSpot> = new Set(["farmhouse"]);
const onGreenhouse: ReadonlySet<TFixedSpot> = new Set(["greenhouse"]);
const awayFromBoth: ReadonlySet<TFixedSpot> = new Set();

const kitchen = { datePlaced: spring + 2, level: 1 };
const nursery = { datePlaced: spring + 5, level: 2 };
const repair = { datePlaced: spring + 4 };

function items(fields: Partial<ICurrentItems> = {}): ICurrentItems {
  return {
    currentCrops: {},
    currentEquipment: {},
    currentGreenhouseRepair: repair,
    currentHouseUpgrades: [kitchen, nursery],
    ...fields,
  };
}

const paintOn = (datePainted: number): IPlannedColorPaint => ({
  colors: { Roof: { hue: 120, lightness: -12, saturation: 60 } },
  datePainted,
});

const eraseOn = (
  erasedSpots: ReadonlySet<TFixedSpot>,
  date: number,
  fields: Partial<ICurrentItems> = {},
) => planFixedErase(items(fields), testFarmMap, erasedSpots, date);

describe("planFixedErase on the farmhouse", () => {
  it("takes back the upgrade on its date and the later ones, and shows the house tiles", () => {
    const erase = eraseOn(onHouse, spring + 5);

    expect(erase.houseUpgrades).toEqual([kitchen]);
    expect(erase.tiles).toHaveLength(9 * 5);
    expect(erase.tiles).toContainEqual({ x: 59, y: 12 });
    expect(erase.greenhouseRepair).toBe(repair);
  });

  it("takes back all the levels on the date of the first level", () => {
    expect(eraseOn(onHouse, spring + 2).houseUpgrades).toEqual([]);
  });

  describe("the paint of the house", () => {
    const cellar = { datePlaced: spring + 9, level: 3 };
    const currentHouseColorPaints = [paintOn(spring + 6), paintOn(spring + 10)];
    const withCellar = {
      currentHouseColorPaints,
      currentHouseUpgrades: [kitchen, nursery, cellar],
    };

    it("takes out the paint from the date that only the levels it takes back could show", () => {
      expect(eraseOn(onHouse, spring + 5, withCellar).houseColorPaints).toEqual(
        [],
      );
    });

    it("keeps the paint that the level that stays can show", () => {
      expect(eraseOn(onHouse, spring + 9, withCellar).houseColorPaints).toEqual(
        currentHouseColorPaints,
      );
    });

    it("keeps the paint as it is when the erase takes back no level", () => {
      expect(eraseOn(onHouse, spring + 3, withCellar).houseColorPaints).toBe(
        currentHouseColorPaints,
      );
      expect(
        eraseOn(awayFromBoth, spring + 5, withCellar).houseColorPaints,
      ).toBe(currentHouseColorPaints);
    });
  });

  it.each([
    ["between 2 upgrades", spring + 3],
    ["after the last upgrade", spring + 9],
    ["before the first upgrade", spring + 1],
  ])(
    "keeps the house as it is %s, with no tiles, because the game cannot take a level back or demolish the house",
    (_, date) => {
      const erase = eraseOn(onHouse, date);

      expect(erase.houseUpgrades).toEqual([kitchen, nursery]);
      expect(erase.tiles).toEqual([]);
    },
  );
});

describe("planFixedErase on the greenhouse", () => {
  it.each([
    ["the repair day", spring + 4],
    ["a later day", spring + 40],
  ])("takes the repair out of the plan on %s", (_, date) => {
    const erase = eraseOn(onGreenhouse, date);

    expect(erase.greenhouseRepair).toBeUndefined();
    expect(erase.tiles).toHaveLength(7 * 6);
    expect(erase.houseUpgrades).toEqual([kitchen, nursery]);
  });

  it("keeps a repair that comes after the date, and a greenhouse with no repair", () => {
    expect(eraseOn(onGreenhouse, spring + 3).greenhouseRepair).toBe(repair);
    expect(
      eraseOn(onGreenhouse, spring + 3, { currentGreenhouseRepair: undefined })
        .tiles,
    ).toEqual([]);
  });
});

describe("planFixedErase with no fixed building to erase", () => {
  it("changes nothing", () => {
    const erase = eraseOn(awayFromBoth, spring + 5);

    expect(erase.houseUpgrades).toEqual([kitchen, nursery]);
    expect(erase.greenhouseRepair).toBe(repair);
    expect(erase.tiles).toEqual([]);
  });
});

describe("getErasableSpots", () => {
  it.each<[string, number, TFixedSpot[]]>([
    ["the farmhouse on the date of an upgrade", spring + 2, ["farmhouse"]],
    ["nothing between an upgrade and the repair", spring + 3, []],
    ["the greenhouse on the repair day", spring + 4, ["greenhouse"]],
    [
      "both on an upgrade after the repair",
      spring + 5,
      ["farmhouse", "greenhouse"],
    ],
    ["the greenhouse on a later day", spring + 9, ["greenhouse"]],
  ])(
    "gives %s as the fixed buildings that an erase changes",
    (_, date, spots) => {
      expect(getErasableSpots(items(), date)).toEqual(spots);
    },
  );
});
