import { testFarmMap } from "../__mocks__/testFarmMap";
import {
  byTile,
  cursorOn,
  drag,
  eraseOn,
  planOf,
  thing,
} from "../__mocks__/testHolders";
import { describeEarlyEnds } from "./earlyEndReasons";
import { getSlotFor } from "./holders";
import { findEarlyEnd, getShownDays } from "./shownDays";
import { getWateredSoilMap } from "./soilMaps";

// The tile of the sprinkler is 40, 40.
const tile = { x: 40, y: 40 };
const sprinklerOn = (date: number, more: Partial<IInstalledEquipment> = {}) =>
  thing("sprinkler", tile, date, more);
const partOn = (equipmentId: string, date: number) =>
  thing(equipmentId, tile, date, { slot: "held" });
const torchOn = (date: number) => thing("torch", tile, date, { slot: "torch" });

const linesOf = (
  plan: ReturnType<typeof planOf>,
  held: IInstalledEquipment,
) => {
  const earlyEnd = findEarlyEnd(plan, held);

  return describeEarlyEnds([held], earlyEnd ? [earlyEnd] : [], 5);
};

describe("the slots of a sprinkler", () => {
  it.each(["sprinkler", "quality_sprinkler", "iridium_sprinkler"])(
    "puts a part of %s in its held slot and the torch in its torch slot",
    (skin) => {
      const sprinkler = sprinklerOn(0, { skin });

      expect(
        ["pressure_nozzle", "enricher", "torch"].map((equipmentId) =>
          getSlotFor(sprinkler, thing(equipmentId, tile, 0)),
        ),
      ).toEqual(["held", "held", "torch"]);
    },
  );

  it("takes no other thing, also not the other torches", () => {
    expect(
      ["wine", "plain_torch", "spirit_torch", "cowboy_hat", "keg"].map(
        (equipmentId) =>
          getSlotFor(sprinklerOn(0), thing(equipmentId, tile, 0)),
      ),
    ).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it("takes a part and the torch at the same time, from any order of clicks", () => {
    const withTorch = planOf(sprinklerOn(0), torchOn(2));
    const withNozzle = planOf(sprinklerOn(0), partOn("pressure_nozzle", 2));

    expect(
      drag("pressure_nozzle", cursorOn(tile), 5, withTorch)
        .installableEquipment,
    ).toEqual([partOn("pressure_nozzle", 5)]);
    expect(
      drag("torch", cursorOn(tile), 5, withNozzle).installableEquipment,
    ).toEqual([torchOn(5)]);
  });

  it("refuses a second part on the day of a part in the sprinkler (🚫)", () => {
    const check = drag(
      "enricher",
      cursorOn(tile),
      5,
      planOf(sprinklerOn(0), partOn("pressure_nozzle", 2)),
    );

    expect(check.installableEquipment).toEqual([]);
    expect(check.blockedTiles).toEqual([tile]);
  });

  it("ends a part early on the day that a later part goes in the sprinkler (⏳)", () => {
    const plan = planOf(sprinklerOn(0), partOn("enricher", 7));
    const [nozzle] = drag(
      "pressure_nozzle",
      cursorOn(tile),
      3,
      plan,
    ).installableEquipment;

    expect(nozzle).toEqual(partOn("pressure_nozzle", 3));
    expect(linesOf(plan, nozzle)).toEqual([
      { icon: "📦", text: "Ends on Sp 8" },
      { icon: "📦", text: "An Enricher is here" },
    ]);
  });

  it("fills each sprinkler of a drag with 1 part", () => {
    const other = thing("sprinkler", { x: 42, y: 40 }, 0);
    const check = drag(
      "pressure_nozzle",
      { x1: 42, x2: 40, y1: 40, y2: 40 },
      5,
      planOf(sprinklerOn(0), other),
    );

    expect(check.installableEquipment).toEqual([
      partOn("pressure_nozzle", 5),
      thing("pressure_nozzle", other, 5, { slot: "held" }),
    ]);
    expect(check.blockedTiles).toEqual([{ x: 41, y: 40 }]);
  });
});

const wateredOn = (date: number, ...things: IInstalledEquipment[]) =>
  getWateredSoilMap(byTile(things), date, testFarmMap)
    .flat()
    .filter((soil) => soil === 0).length;

describe("the water range of a sprinkler with a part", () => {
  const nozzle = { ...partOn("pressure_nozzle", 5), dateDestroyed: 8 };

  it("is 1 tile bigger on the days that the Pressure Nozzle is in the sprinkler", () => {
    expect(
      [3, 5, 7, 8].map((date) => wateredOn(date, sprinklerOn(0), nozzle)),
    ).toEqual([4, 8, 8, 4]);
  });

  it("is 1 tile bigger for each sprinkler, as the game makes it", () => {
    expect(
      ["quality_sprinkler", "iridium_sprinkler"].map((skin) =>
        wateredOn(5, sprinklerOn(0, { skin }), nozzle),
      ),
    ).toEqual([24, 48]);
  });

  it("does not change with the Enricher, or with a nozzle with no sprinkler", () => {
    expect(wateredOn(5, sprinklerOn(0), partOn("enricher", 5))).toBe(4);
    expect(wateredOn(5, sprinklerOn(0, { dateDestroyed: 4 }), nozzle)).toBe(0);
  });
});

describe("a part and a torch in a sprinkler that goes", () => {
  it("end on the day of the erase of the sprinkler, with a ⏳ line that its sprinkler goes", () => {
    const sprinkler = sprinklerOn(0, { dateDestroyed: 10 });
    const plan = planOf(sprinkler);

    [partOn("pressure_nozzle", 5), torchOn(5)].forEach((held) => {
      expect(getShownDays(planOf(sprinkler, held), held)).toEqual({
        firstDay: 5,
        lastDay: 9,
      });
      expect(linesOf(plan, held)).toEqual([
        { icon: "📦", text: "Ends on Sp 11" },
        { icon: "📦", text: "Its sprinkler goes" },
      ]);
    });
  });

  it("go with the erases first, 1 for each erase, and the sprinkler last", () => {
    const first = eraseOn(
      planOf(sprinklerOn(0), partOn("enricher", 2), torchOn(3)),
      tile,
      6,
    );
    const second = eraseOn(first.plan, tile, 6);
    const third = eraseOn(second.plan, tile, 6);

    expect([first, second, third].map(({ taken }) => taken)).toEqual([
      [partOn("enricher", 2)],
      [torchOn(3)],
      [sprinklerOn(0)],
    ]);
  });
});
