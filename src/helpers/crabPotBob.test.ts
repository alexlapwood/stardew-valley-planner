import {
  getBobTopTime,
  getBobTurn,
  getCrabPotBob,
  getExactBob,
  getNextBobStep,
  getPotTop,
} from "./crabPotBob";

describe("getCrabPotBob", () => {
  it("bobs 0 to 16 world pixels by the sine of the time over 500 ms and 64 × the column, cut to whole world pixels (SV › CrabPot.draw)", () => {
    expect(getCrabPotBob(0, 0)).toBe(8);
    expect(getCrabPotBob(0, 500 * Math.asin(0.6))).toBe(12);
    expect(getCrabPotBob(1, 0)).toBe(Math.trunc(Math.sin(64) * 8 + 8));
    expect(getCrabPotBob(0, 250 * Math.PI)).toBe(16);
    expect(getCrabPotBob(0, 750 * Math.PI)).toBe(0);
  });
});

describe("getBobTopTime", () => {
  it("gives the time when the pot is at the top of its bob, 1 time in each turn of 1000π ms", () => {
    const top = getBobTopTime(0, 0);

    expect(top).toBeCloseTo(750 * Math.PI);
    expect(getBobTopTime(0, 1) - top).toBeCloseTo(1000 * Math.PI);
    expect(getExactBob(0, top)).toBeCloseTo(0);
    expect(getExactBob(5, getBobTopTime(5, 3))).toBeCloseTo(0);
  });
});

describe("getBobTurn", () => {
  it("gives the turn of the last top at or before the time", () => {
    const top = getBobTopTime(2, 7);

    expect(getBobTurn(2, top + 1)).toBe(7);
    expect(getBobTurn(2, top - 1)).toBe(6);
  });
});

describe("getPotTop", () => {
  it("puts the pot on whole canvas pixels, 4 world pixels to each", () => {
    expect(getPotTop(320, 8)).toBe(322);
    expect(getPotTop(320, 1)).toBe(320);
    expect(getPotTop(320, 2)).toBe(321);
    expect(getPotTop(309.5, 0)).toBe(310);
    expect(getPotTop(309.5, 3)).toBe(310);
    expect(getPotTop(309.5, 4)).toBe(311);
  });
});

const topAt = (time: number) => getPotTop(309.5, getCrabPotBob(0, time));

describe("getNextBobStep", () => {
  it("gives the time when the pot gets to the next canvas pixel", () => {
    const pot = { column: 0, top: 320 };
    const step = getNextBobStep(pot, 0);

    expect(step).toBeCloseTo(500 * Math.asin(0.25));
    expect(getPotTop(320, getCrabPotBob(0, Math.floor(step)))).toBe(322);
    expect(getPotTop(320, getCrabPotBob(0, Math.ceil(step)))).toBe(323);
  });

  it("finds the steps of a pot with half a pixel in its top, on the way up", () => {
    const pot = { column: 0, top: 309.5 };
    const start = 250 * Math.PI + 1;
    const step = getNextBobStep(pot, start);

    expect(step).toBeCloseTo((500 * 5 * Math.PI) / 6);
    expect(topAt(Math.floor(step))).toBe(313);
    expect(topAt(Math.ceil(step))).toBe(312);
  });
});
