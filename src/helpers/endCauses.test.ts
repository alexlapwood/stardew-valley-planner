import { byTile, planBush } from "../__helpers__/bushes";
import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  findEndedThings,
  findNewThingCauses,
  getFirstCutDay,
} from "./endCauses";
import type { TPlanThing } from "./planThings";
import type { IPlanThings } from "./shownDays";
import { findBuildingCuts, findItemCuts, getCut } from "./tileCuts";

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
const grass = (x: number, y: number, date: number) =>
  equipment("grass_starter", "grass_starter", x, y, date);
const wine = (x: number, y: number, date: number) =>
  equipment("wine", "wine", x, y, date, { slot: "held" });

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
): IPlannedBuilding {
  return { buildingId, datePlaced, x, y };
}

function planWith(things: readonly TPlanThing[]): IPlanThings {
  return {
    currentBuildings: things.filter(
      (thing): thing is IPlannedBuilding => "buildingId" in thing,
    ),
    currentCrops: byTile(
      things.filter(
        (thing): thing is TPlantedItem =>
          !("buildingId" in thing) && thing.type !== "equipment",
      ),
    ),
    currentEquipment: byTile(
      things.filter(
        (thing): thing is IInstalledEquipment =>
          !("buildingId" in thing) && thing.type === "equipment",
      ),
    ),
    farmMap: testFarmMap,
  };
}

// The barn at 10, 30 covers x 10-16 and y 30-33, and the tile below its door
// is 11, 34. The silo at 16, 28 covers 16, 30 of the barn.
const barnThings: [string, TPlanThing][] = [
  ["barn", building("barn", 10, 30, 10)],
  ["later silo on a barn tile", building("silo", 16, 28, 20)],
  ["later parsnip on a barn tile", parsnip(16, 33, 30)],
  ["chest under the barn", chest(12, 31, 0)],
  ["chest of the barn day on a barn tile", chest(15, 31, 10)],
  ["grass under the barn", grass(13, 31, 0)],
  ["grass of the barn day under the barn", grass(14, 32, 10)],
  ["floor under the barn", woodFloor(15, 32, 0)],
  ["shipping bin below the barn door", building("shipping_bin", 11, 34, 5)],
];

// The tile below the door of the barn at 40, 30 is 41, 34.
const doorThings: [string, TPlanThing][] = [
  ["barn with a chest below its door", building("barn", 40, 30, 12)],
  ["chest below the door", chest(41, 34, 0)],
  ["floor below the door", woodFloor(41, 34, 0)],
];

// The Well at 20, 30 covers x 20-22 and y 30-32, and takes the floors off.
const wellThings: [string, TPlanThing][] = [
  ["Well", building("well", 20, 30, 10)],
  ["floor under the Well", woodFloor(21, 31, 0)],
  ["floor of the Well day under the Well", woodFloor(22, 32, 10)],
  ["later sprinkler on a Well tile", sprinkler(20, 30, 20)],
];

// The Cabin at 30, 30 has a solid tile at 31, 31, an open corner at 30, 32
// that takes items, and a porch at 31-33, 32 that the player walks over.
const cabinThings: [string, TPlanThing][] = [
  ["Cabin", building("cabin", 30, 30, 5)],
  ["chest on the open corner", chest(30, 32, 0)],
  ["chest on the porch", chest(31, 32, 0)],
  ["grass on the porch", grass(32, 32, 0)],
  ["later grass on the porch", grass(33, 32, 9)],
  ["later grass on a solid tile", grass(31, 31, 9)],
];

// A later fruit tree ends the fruit trees and wild trees within 2 tiles of it
// (trees.json › treeSpacing), and a later wild tree or tea bush ends none.
const treeThings: [string, TPlanThing][] = [
  ["apple", tree("apple", 5, 5, 0)],
  ["oak", tree("oak_tree", 5, 8, 0)],
  [
    "tapper in the oak",
    equipment("tapper", "tapper", 5, 8, 3, { slot: "tapper" }),
  ],
  ["tea bush", tree("tea_bush", 6, 6, 0)],
  ["later cherry near the apple, oak and tea bush", tree("cherry", 7, 7, 10)],
  ["apple of the cherry day near the cherry", tree("apple", 9, 5, 10)],
  ["peach", tree("peach", 20, 5, 0)],
  ["later maple near the peach", tree("maple_tree", 21, 5, 10)],
];

const groundThings: [string, TPlanThing][] = [
  ["parsnip", parsnip(3, 12, 0)],
  ["later sprinkler on the parsnip", sprinkler(3, 12, 6)],
  ["grass", grass(5, 12, 0)],
  ["later floor on the grass", woodFloor(5, 12, 6)],
  ["grass under a later chest", grass(6, 12, 0)],
  ["later chest on the grass", chest(6, 12, 5)],
  ["chest of day 4", chest(8, 12, 4)],
  ["other chest of day 4", chest(8, 12, 4)],
];

const signThings: [string, TPlanThing][] = [
  ["sign", equipment("sign", "wood_sign", 40, 20, 0)],
  ["wine in the sign", wine(40, 20, 3)],
  ["later wine in the sign", wine(40, 20, 5)],
  ["later chest on the sign", chest(40, 20, 7)],
];

// The tile below the door of the barn at 50, 36 is 51, 40.
const bushThings: [string, TPlanThing][] = [
  ["barn with a fixed bush below its door", building("barn", 50, 36, 7)],
  [
    "fixed bush below the door",
    planBush("small", { x: 51, y: 40 }, { destroyable: false }),
  ],
  ["later parsnip on the fixed bush", parsnip(51, 40, 5)],
  ["bush", planBush("medium", { x: 54, y: 40 })],
  ["later parsnip on the bush", parsnip(55, 40, 5)],
];

const fixture = [
  ...barnThings,
  ...doorThings,
  ...wellThings,
  ...cabinThings,
  ...treeThings,
  ...groundThings,
  ...signThings,
  ...bushThings,
];
const things = fixture.map(([, thing]) => thing);
const names = new Map(fixture.map(([name, thing]) => [thing, name]));
const nameOf = (thing: TPlanThing) =>
  names.get(thing) ?? "a thing that is not in the plan";

const plan = planWith(things);
const found = findBuildingCuts(
  findItemCuts(plan.currentCrops, plan.currentEquipment),
  plan.currentBuildings ?? [],
);
const causesOf = (thing: TPlanThing) => findNewThingCauses(found, thing);

const endedBy = (thing: TPlanThing) =>
  findEndedThings(found, thing).map(nameOf).toSorted();

// A holder ends what it holds on the day that it goes, not on its start day,
// so findEndedThings does not give the held things of a holder.
const endedAsCauseBy = (thing: TPlanThing) =>
  things
    .filter((other) =>
      causesOf(other).some(
        (cause) => cause.thing === thing && cause.reason !== "holder",
      ),
    )
    .map(nameOf)
    .toSorted();

const byName = <T>(valueOf: (thing: TPlanThing) => T) =>
  Object.fromEntries(fixture.map(([name, thing]) => [name, valueOf(thing)]));

// findEndedThings, findNewThingCauses and the tile cuts each have a copy of
// the lookup of the end rules. When a rule is in only some of them, an erase
// brings back a thing that the erased thing ended (keepEnds), or a new thing
// shows other days than it does once it is in the plan (shownDays).
describe("the end lookups of a plan with many kinds of things", () => {
  it("finds a cause of each reason, so that each end rule is in the checks", () => {
    expect(
      new Set(
        things.flatMap((thing) => causesOf(thing).map(({ reason }) => reason)),
      ),
    ).toEqual(new Set(["cut", "door", "holder", "spacing", "tile"]));
  });

  it("ends on the start day of a thing the things whose causes give that thing, but for its held things", () => {
    expect(byName(endedBy)).toEqual(byName(endedAsCauseBy));
  });

  it("cuts each thing on the day of its first cause", () => {
    expect(byName((thing) => getCut(found, thing))).toEqual(
      byName((thing) => getFirstCutDay(causesOf(thing))),
    );
  });
});
