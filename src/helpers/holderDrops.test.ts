import { cursorOn, drag, planOf, thing } from "../__mocks__/testHolders";
import { findEarlyEnd } from "./shownDays";

// The holders are 1 by 1 at 11, 20, and the drag goes along the row from 10
// to 12, over the holder.
const holderTile = { x: 11, y: 20 };
const row = { x1: 12, x2: 10, y1: 20, y2: 20 };
const date = 5;

const floorOn = (
  x: number,
  dateInstalled: number,
  more: Partial<IInstalledEquipment> = {},
) => thing("flooring", { x, y: holderTile.y }, dateInstalled, more);
const floorUnder = (more: Partial<IInstalledEquipment> = {}) =>
  floorOn(holderTile.x, 0, more);
const heldFloor = floorOn(holderTile.x, date, { slot: "held" });
const path = [floorOn(10, date), floorOn(11, date), floorOn(12, date)];
const pathThroughHolder = [floorOn(10, date), heldFloor, floorOn(12, date)];

const signOf = (skin: string) => thing("sign", holderTile, 0, { skin });
const holdersOfFloors: [string, IInstalledEquipment][] = [
  ["Wood Sign", signOf("wood_sign")],
  ["Stone Sign", signOf("stone_sign")],
  ["Dark Sign", signOf("dark_sign")],
  ["Item Pedestal", thing("item_pedestal", holderTile, 0)],
  ["Oak End Table", thing("oak_end_table", holderTile, 0)],
];
const [[, woodSign]] = holdersOfFloors;
const wineOn = (dateInstalled: number) =>
  thing("wine", holderTile, dateInstalled, { slot: "held" });

describe("a floor dragged over a holder that takes it", () => {
  it.each(holdersOfFloors)(
    "goes under a %s with no floor under it, and leaves its slot empty",
    (_, holder) => {
      const check = drag("flooring", row, date, planOf(holder));

      expect(check.installableEquipment).toEqual(path);
      expect(check.holders.size).toBe(0);
    },
  );

  it.each(holdersOfFloors)(
    "goes in a %s that has a floor under it",
    (_, holder) => {
      const check = drag("flooring", row, date, planOf(holder, floorUnder()));

      expect(check.installableEquipment).toEqual(pathThroughHolder);
      expect([...check.holders.values()]).toEqual([holder]);
    },
  );

  it.each([
    ["that goes before the day of the drag", floorUnder({ dateDestroyed: 5 })],
    ["that comes after the day of the drag", floorOn(holderTile.x, 8)],
    ["that is in its slot", floorOn(holderTile.x, 2, { slot: "held" })],
  ])("goes under a sign with a floor %s", (_, floor) => {
    expect(
      drag("flooring", row, date, planOf(woodSign, floor)).installableEquipment,
    ).toEqual(path);
  });

  it("goes in a sign with a floor under it on the day of the drag, where a later floor ended the first one", () => {
    const plan = planOf(woodSign, floorUnder(), floorOn(holderTile.x, 3));

    expect(drag("flooring", row, date, plan).installableEquipment).toEqual(
      pathThroughHolder,
    );
  });

  it("is refused by a sign with a floor under it and a thing in its slot on the day of the drag (🚫), with a red tile", () => {
    const check = drag(
      "flooring",
      row,
      date,
      planOf(woodSign, floorUnder(), wineOn(3)),
    );

    expect(check.installableEquipment).toEqual([path[0], path[2]]);
    expect(check.notInstallableEquipment).toEqual([heldFloor]);
    expect(check.blockedTiles).toEqual([holderTile]);
  });

  it("goes in a sign with a floor under it before a later thing in its slot, which ends it early (⏳)", () => {
    const plan = planOf(woodSign, floorUnder(), wineOn(7));
    const check = drag("flooring", row, date, plan);

    expect(check.installableEquipment).toEqual(pathThroughHolder);
    expect(findEarlyEnd(plan, heldFloor)?.cause).toMatchObject({
      day: 7,
      reason: "tile",
    });
  });
});

describe("a floor clicked on a holder that takes it", () => {
  it.each(holdersOfFloors)(
    "goes in a %s, with or without a floor under it",
    (_, holder) => {
      const click = (...under: IInstalledEquipment[]) =>
        drag("flooring", cursorOn(holderTile), date, planOf(holder, ...under))
          .installableEquipment;

      expect(click()).toEqual([heldFloor]);
      expect(click(floorUnder())).toEqual([heldFloor]);
    },
  );

  it("is refused by a sign with a thing in its slot on the day of the click (🚫)", () => {
    const check = drag(
      "flooring",
      cursorOn(holderTile),
      date,
      planOf(woodSign, wineOn(3)),
    );

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual([holderTile]);
  });
});

describe("a floor over a thing that holds no floor", () => {
  it("goes under a Text Sign, which holds only its text, with a click and with a drag", () => {
    const textSign = signOf("text_sign");

    expect(
      drag("flooring", cursorOn(holderTile), date, planOf(textSign))
        .installableEquipment,
    ).toEqual([path[1]]);
    expect(
      drag("flooring", row, date, planOf(textSign)).installableEquipment,
    ).toEqual(path);
  });
});

describe("a thing that is not a floor, dragged over a sign", () => {
  it("goes in the sign, with no floor under it", () => {
    expect(
      drag("keg", row, date, planOf(woodSign)).installableEquipment,
    ).toContainEqual(thing("keg", holderTile, date, { slot: "held" }));
  });
});
