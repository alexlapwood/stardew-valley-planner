import { planBush } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import { findBushOn, getBushTiles } from "../helpers/bushes";
import { getShownDays, getShownPlan } from "../helpers/shownDays";
import {
  type IFarmData,
  readFarmData,
  toFarmFile,
  toSavedFarmData,
} from "../state/farmData";
import { newFarmData, noFarmPlants, noFarmStart } from "../state/plan";
import { type IBushCut, loadToV7, migrateToV7, readBushCuts } from "./v7";

const exportedFarms = import.meta.glob<IFarmMapFile>(
  "../../public/data/game/farms/*.json",
  { eager: true, import: "default" },
);

const parsnipOn = (x: number, datePlanted: number): IPlantedCrop => ({
  cropId: "parsnip",
  datePlanted,
  type: "crop",
  x,
  y: 5,
});

const chestOn = (x: number, dateInstalled: number): IInstalledEquipment => ({
  dateInstalled,
  equipmentId: "chest",
  skin: "chest",
  type: "equipment",
  x,
  y: 5,
});

// lastDay is the last day that the bush layer showed the bush, with the cuts
// of the plan and the load fix that cut a destroyable bush on the first day
// of the first thing on its tiles or below a door there. A bush that never
// showed has -1, and a bush that always showed has none.
interface IOldBush {
  bush: IFarmBush;
  lastDay?: number;
}

// The barn at 29, 1 has the tile below its door at 30, 5, the tile of bush C.
const barn: IPlannedBuilding = {
  buildingId: "barn",
  datePlaced: 6,
  x: 29,
  y: 1,
};

const oldBushes: Record<string, IOldBush> = {
  a: {
    bush: { destroyable: true, size: "medium", x: 10, y: 5 },
    lastDay: 11,
  },
  b: { bush: { destroyable: true, size: "large", x: 20, y: 5 }, lastDay: 8 },
  c: { bush: { destroyable: true, size: "small", x: 30, y: 5 }, lastDay: 5 },
  d: { bush: { destroyable: true, size: "small", x: 40, y: 5 }, lastDay: -1 },
  e: {
    bush: { destroyable: false, noShadow: true, size: "small", x: 50, y: 5 },
  },
  f: { bush: { destroyable: true, size: "walnut", x: 60, y: 5 } },
  g: { bush: { destroyable: true, size: "small", x: 70, y: 5 }, lastDay: -1 },
};

const mapBushes = Object.values(oldBushes).map(({ bush }) => bush);

// Bush A has a cut on day 12, B a parsnip on its last tile from day 9 and a
// chest from day 15, C a cut on day 20 and the door of the barn from day 6,
// D a cut on day 0, E a cut that the game cannot make and a parsnip from day
// 4, and G a chest from day 0.
const cuts: IBushCut[] = [
  { dateCut: 12, x: 10, y: 5 },
  { dateCut: 20, x: 30, y: 5 },
  { dateCut: 0, x: 40, y: 5 },
  { dateCut: 3, x: 50, y: 5 },
];

const oldPlan: IFarmData = {
  ...newFarmData("forest"),
  buildings: [barn],
  crops: { 5: { 22: [parsnipOn(22, 9)], 50: [parsnipOn(50, 4)] } },
  equipment: { 5: { 21: [chestOn(21, 15)], 70: [chestOn(70, 0)] } },
};

const days = [0, 1, 4, 5, 6, 8, 9, 11, 12, 15, 20, 100, 400];

const toPlanThings = ({ buildings, crops, equipment }: IFarmData) => ({
  currentBuildings: buildings,
  currentCrops: crops,
  currentEquipment: equipment,
  farmMap: testFarmMap,
});

describe("the version 7 step", () => {
  const { badItems, data } = migrateToV7(oldPlan, cuts, mapBushes);
  const shown = getShownPlan(toPlanThings(data));

  it.each(Object.entries(oldBushes))(
    "shows bush %s on each of its tiles on the same days as the bush layer did",
    (_, { bush, lastDay }) => {
      const wasShown = (date: number) =>
        lastDay === undefined || date <= lastDay;

      getBushTiles(bush).forEach((tile) => {
        expect(
          days.map(
            (date) => findBushOn(shown.currentCrops, tile, date) !== undefined,
          ),
        ).toEqual(days.map(wasShown));
      });
    },
  );

  it("shows the other things of the plan on the same days as before", () => {
    const before = toPlanThings(oldPlan);
    const after = toPlanThings(data);
    const things = [
      barn,
      parsnipOn(22, 9),
      parsnipOn(50, 4),
      chestOn(21, 15),
      chestOn(70, 0),
    ];

    expect(things.map((thing) => getShownDays(after, thing))).toEqual(
      things.map((thing) => getShownDays(before, thing)),
    );
  });

  it("keeps the size and the flags of each bush, and adds no bush that never showed", () => {
    expect(data.crops[5][40]).toBeUndefined();
    expect(data.crops[5][70]).toBeUndefined();
    expect(data.crops[5][50]).toEqual([
      planBush(
        "small",
        { x: 50, y: 5 },
        { destroyable: false, noShadow: true },
      ),
      parsnipOn(50, 4),
    ]);
    expect(data.crops[5][60]).toEqual([planBush("walnut", { x: 60, y: 5 })]);
  });

  it("reports the cut of a bush that the game cannot cut, and leaves the plan that it reads as it is", () => {
    expect(badItems).toEqual([{ path: "cutBushes[3]", value: cuts[3] }]);
    expect(oldPlan.crops).toEqual({
      5: { 22: [parsnipOn(22, 9)], 50: [parsnipOn(50, 4)] },
    });
  });

  it.each(Object.entries(exportedFarms))(
    "gives an old plan with nothing on it the same bushes of %s as a new plan",
    (_, { farm }) => {
      const { bushes } = farm;
      const newPlan = newFarmData("forest", noFarmStart, {
        ...noFarmPlants,
        bushes,
      });

      expect(bushes.length).toBeGreaterThan(0);
      expect(migrateToV7(newFarmData("forest"), [], bushes).data.crops).toEqual(
        newPlan.crops,
      );
    },
  );

  it("reports a cut on a tile with no bush, or not on the first tile of its bush", () => {
    const badCuts = [
      { dateCut: 4, x: 11, y: 5 },
      { dateCut: 4, x: 3, y: 3 },
    ];

    expect(migrateToV7(oldPlan, badCuts, mapBushes).badItems).toEqual([
      { path: "cutBushes[0]", value: badCuts[0] },
      { path: "cutBushes[1]", value: badCuts[1] },
    ]);
  });
});

describe("readBushCuts", () => {
  const cut = { dateCut: 12, x: 40, y: 20 };

  it("reads no cuts when the file has none", () => {
    expect(readBushCuts(undefined)).toEqual({ badItems: [], cuts: [] });
  });

  it("drops a cut that is not a cut, and a second cut of the same bush", () => {
    const theories = [
      { x: 1, y: 2 },
      { dateCut: "3", x: 1, y: 2 },
      { dateCut: 3, x: 1.5, y: 2 },
      { dateCut: 3, x: 1, y: "2" },
      null,
      { ...cut, dateCut: 30 },
    ];

    expect(readBushCuts([cut, ...theories])).toEqual({
      badItems: theories.map((value, index) => ({
        path: `cutBushes[${index + 1}]`,
        value,
      })),
      cuts: [cut],
    });
  });

  it("reads no cuts from a value that is not a list", () => {
    expect(readBushCuts(cut)).toEqual({
      badItems: [{ path: "cutBushes", value: cut }],
      cuts: [],
    });
  });
});

describe("the read of a plan file and the bushes", () => {
  const cut = { dateCut: 12, x: 40, y: 20 };
  const fileOf = (version: number, more: Record<string, unknown> = {}) => ({
    ...toFarmFile(newFarmData("forest")),
    cutBushes: [cut],
    version,
    ...more,
  });

  it.each([4, 5, 6])(
    "gives the cuts of a version %i file to the step that needs the farm map",
    (version) => {
      expect(readFarmData(fileOf(version))).toMatchObject({
        badItems: [],
        bushCuts: [cut],
      });
    },
  );

  it("gives a version 7 file no cuts, so its bushes never come again, drops its cutBushes, and saves it with the version of the planner", () => {
    const read = readFarmData(fileOf(7));

    expect(read).toEqual({ badItems: [], data: newFarmData("forest") });
    expect(JSON.parse(toSavedFarmData(newFarmData("forest")))).toMatchObject({
      version: 8,
    });
  });

  it("does not load the farm map for a plan of version 7", async () => {
    const loadFarmBushes = vi.fn(() => Promise.resolve({ bushes: [] }));
    const data = newFarmData("forest");

    expect(await loadToV7(data, undefined, loadFarmBushes)).toEqual({
      badItems: [],
      data,
    });
    expect(loadFarmBushes).not.toHaveBeenCalled();
  });

  it("saves the bushes of a plan with the crops and reads them back", () => {
    const data: IFarmData = {
      ...newFarmData("forest"),
      crops: {
        5: {
          10: [planBush("medium", { x: 10, y: 5 }, { dateDestroyed: 9 })],
          50: [
            planBush(
              "small",
              { x: 50, y: 5 },
              { destroyable: false, noShadow: true },
            ),
          ],
        },
      },
    };

    expect(readFarmData(JSON.parse(toSavedFarmData(data)))).toEqual({
      badItems: [],
      data,
    });
  });

  it.each([
    ["of a size that the planner does not know", { size: "huge" }],
    ["with no destroyable flag", { destroyable: undefined }],
    ["with a noShadow flag that is not true", { noShadow: false }],
    ["that starts after day 0", { datePlanted: 3 }],
    [
      "that the game cannot cut, with an end",
      { dateDestroyed: 4, destroyable: false },
    ],
  ])("drops a bush %s", (_, more) => {
    const bush = { ...planBush("small", { x: 10, y: 5 }), ...more };
    const read = readFarmData(fileOf(7, { crops: { 5: { 10: [bush] } } }));

    expect(read?.badItems).toEqual([{ path: "crops[5][10][0]", value: bush }]);
  });
});
