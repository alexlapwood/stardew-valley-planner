import {
  getCurseAct,
  getNextCurseStart,
  getUpdate,
  getUpdateTime,
  updatesPerTenMinutes,
} from "./mannequinCurse";

const tile = { x: 10, y: 20 };

// On the tile at 10, 20, the game shows the eyes at 12, 3431 and 4015 ten
// minutes, and shakes the mannequin at 474 and 1337.
const eyesTenMinutes = [12, 3431, 4015];
const shakeTenMinutes = [474, 1337];

function firstEyes(at: IFarmTile) {
  const act = getCurseAct(at, getUpdateTime(getNextCurseStart(at, 0)));

  if (act === undefined) {
    throw new Error("no eyes on the tile in a day");
  }

  return act;
}

describe("the clock of the curse", () => {
  it("passes 10 game minutes each 438 updates, 7300 ms, as SV › Game1.UpdateGameClock adds 16 ms for each update until the sum is over 7000", () => {
    expect(updatesPerTenMinutes).toBe(438);
    expect(getUpdateTime(updatesPerTenMinutes)).toBe(7300);
  });

  it("gives each update its first whole millisecond", () => {
    expect([0, 1, 2, 3, 438].map(getUpdateTime)).toEqual([0, 17, 34, 50, 7300]);
    expect(
      [0, 1, 2, 3, 438].map((update) => getUpdate(getUpdateTime(update))),
    ).toEqual([0, 1, 2, 3, 438]);
  });
});

describe("the acts of a cursed mannequin", () => {
  it("does nothing at time 0, so the still map of reduced motion shows no curse", () => {
    for (let x = 0; x < 2000; x += 1) {
      expect(getCurseAct({ x, y: 7 }, 0)).toBeUndefined();
    }
  });

  it("shows its eyes at the chance of the game by day, 0.001 × 0.66 × 0.5 each 10 minutes, and nothing for a turn or a shake (SV › Objects.Mannequin.minutesElapsed)", () => {
    const lengths: number[] = [];
    const samples = 1_000_000;

    for (let x = 0; x < 1000; x += 1) {
      for (let tenMinutes = 1; tenMinutes <= samples / 1000; tenMinutes += 1) {
        const act = getCurseAct(
          { x, y: 30 },
          getUpdateTime(tenMinutes * updatesPerTenMinutes),
        );

        if (act !== undefined) {
          lengths.push(act.end - act.start);
        }
      }
    }

    expect(lengths.length).toBeGreaterThan(250);
    expect(lengths.length).toBeLessThan(410);
    expect(new Set(lengths)).toEqual(new Set([156]));
  });

  it("shows the eyes on the rolls of the game, and nothing on its shakes, which move the mannequin by ¼ of a pixel of the canvas", () => {
    const starts: number[] = [];
    let time = 0;

    eyesTenMinutes.forEach(() => {
      const start = getNextCurseStart(tile, time);

      starts.push(start / updatesPerTenMinutes);
      time = getUpdateTime(start);
    });

    expect(starts).toEqual(eyesTenMinutes);
    shakeTenMinutes.forEach((tenMinutes) => {
      const start = tenMinutes * updatesPerTenMinutes;

      Array.from({ length: updatesPerTenMinutes }, (_, i) => start + i).forEach(
        (update) => {
          expect(getCurseAct(tile, getUpdateTime(update))).toBeUndefined();
        },
      );
    });
  });

  it("starts the eyes on the update that passes the 10 minutes, and shows them for 156 updates, as the 2500 ms timer loses 16 on each", () => {
    const act = firstEyes(tile);

    expect(act.start % updatesPerTenMinutes).toBe(0);
    expect(act.end - act.start).toBe(156);
    expect(getCurseAct(tile, getUpdateTime(act.start) - 1)).toBeUndefined();
    expect(getCurseAct(tile, getUpdateTime(act.end - 1))).toEqual(act);
    expect(getCurseAct(tile, getUpdateTime(act.end))).toBeUndefined();
  });

  it("gives the same acts for the same tile and time, in any order and on any number of asks", () => {
    const times = Array.from({ length: 300 }, (_, i) => i * 997_331);
    const forward = times.map((time) => getCurseAct(tile, time));
    const backward = times.toReversed().map((time) => getCurseAct(tile, time));

    expect(backward.toReversed()).toEqual(forward);
    expect(times.map((time) => getCurseAct(tile, time))).toEqual(forward);
  });

  it("acts at other times on other tiles", () => {
    const starts = Array.from({ length: 20 }, (_, x) =>
      getNextCurseStart({ x, y: 20 }, 0),
    );

    expect(new Set(starts).size).toBeGreaterThan(15);
  });

  it("finds the next act, with none before it", () => {
    const start = getNextCurseStart(tile, 0);
    const before = Array.from(
      { length: start / updatesPerTenMinutes },
      (_, tenMinutes) =>
        getCurseAct(tile, getUpdateTime(tenMinutes * updatesPerTenMinutes)),
    );

    expect(before.filter((act) => act !== undefined)).toEqual([]);
    expect(getNextCurseStart(tile, getUpdateTime(start))).toBeGreaterThan(
      start,
    );
  });
});
