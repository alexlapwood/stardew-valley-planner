import { testFarmMap } from "../__mocks__/testFarmMap";
import { planOf, thing } from "../__mocks__/testHolders";
import { createPatternGap, type IOldTile } from "./dragGap";
import { checkEquipmentDrag, equipmentForRegion } from "./equipmentPlacement";

// An old Quality Sprinkler at 11, 20 holds a Pressure Nozzle from day 3 to
// day 8, and the drag goes along row 20 from 16 to 7.
const row = 20;
const oldTile = { x: 11, y: row };
const oldSprinkler = thing("sprinkler", oldTile, 0, {
  skin: "quality_sprinkler",
});
const nozzle = thing("pressure_nozzle", oldTile, 3, {
  dateDestroyed: 9,
  slot: "held",
});
const dragRow = { x1: 7, x2: 16, y1: row, y2: row };
const qualityPattern = { across: 3, down: 3, shift: 0 };

function placedXs(date: number) {
  return checkEquipmentDrag(
    equipmentForRegion(
      { id: "sprinkler", skin: "quality_sprinkler", type: "equipment" },
      dragRow,
      date,
    ),
    planOf(oldSprinkler, nozzle),
    testFarmMap,
  ).installableEquipment.map(({ x }) => x);
}

describe("a Quality Sprinkler drag beside an old one with a Pressure Nozzle", () => {
  it("keeps the new ones 2.5 tiles or more from the old one on the days of the nozzle, as its bigger range", () => {
    expect(placedXs(3)).toEqual([16, 7]);
    expect(placedXs(8)).toEqual([16, 7]);
  });

  it("keeps the new ones only 1.5 tiles or more from it before and after the nozzle", () => {
    expect(placedXs(2)).toEqual([16, 13, 7]);
    expect(placedXs(9)).toEqual([16, 13, 7]);
  });

  it("puts the new ones on the pattern of the range in hand on each day", () => {
    [2, 5, 9].forEach((date) => {
      expect(placedXs(date).every((x) => (16 - x) % 3 === 0)).toBe(true);
    });
  });
});

const keepsBeside = (old: IOldTile, x: number) =>
  createPatternGap(qualityPattern, [old]).keeps(
    { x, y: 0 },
    { at: () => undefined },
  );

describe("createPatternGap with the spacing of an old thing", () => {
  it("keeps the new things half as far away as 2 things of the pattern of the old thing are", () => {
    expect(keepsBeside({ spacing: 25, x: 0, y: 0 }, 2)).toBe(false);
    expect(keepsBeside({ spacing: 25, x: 0, y: 0 }, 3)).toBe(true);
    expect(keepsBeside({ x: 0, y: 0 }, 2)).toBe(true);
  });

  it("finds an old thing that keeps the new things away farther than the reach of the pattern", () => {
    expect(keepsBeside({ spacing: 81, x: 5, y: 0 }, 9)).toBe(false);
  });
});
