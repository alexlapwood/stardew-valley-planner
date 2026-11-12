import { planOf, thing } from "../__mocks__/testHolders";
import { items } from "../data/game/items.json";
import {
  getCurseAct,
  getNextCurseStart,
  getUpdateTime,
  updatesPerTenMinutes,
} from "./mannequinCurse";
import {
  getCursesNextChange,
  getShownCursedMannequins,
  isCursedMannequin,
  isCursedMannequinInHand,
  toClockMannequin,
} from "./mannequinCurseClock";
import { getMannequinEyesPiece } from "./mannequinLook";

const tile = { x: 10, y: 20 };
const curse = items.cursed_mannequin_m.skins.cursed_mannequin_m?.curse;

const cursedIn = (turn: number) =>
  thing("cursed_mannequin_m", tile, 0, turn === 0 ? {} : { turn });

const lookAt = (mannequin: IInstalledEquipment, time: number) =>
  JSON.stringify(getMannequinEyesPiece(mannequin, time));

const eyesStart = getNextCurseStart(tile, 0);

describe("getShownCursedMannequins", () => {
  it("gives the cursed mannequins on the date, with eyes only in a turn that shows them", () => {
    const plan = planOf(
      cursedIn(0),
      thing("cursed_mannequin_f", { x: 12, y: 20 }, 0, { turn: 2 }),
      thing("cursed_mannequin_f", { x: 13, y: 20 }, 0, { dateDestroyed: 2 }),
      thing("mannequin_m", { x: 14, y: 20 }, 0),
    );

    expect(getShownCursedMannequins(plan, 4)).toEqual([
      {
        eyes: { frameDuration: curse?.eyeFrameMs, frames: curse?.eyeFrames },
        tile,
      },
      { tile: { x: 12, y: 20 } },
    ]);
    expect(curse?.eyeFrames).toHaveLength(27);
  });

  it("tells a cursed mannequin, also in hand", () => {
    expect(isCursedMannequin(cursedIn(0))).toBe(true);
    expect(isCursedMannequin(thing("mannequin_f", tile, 0))).toBe(false);
    expect(
      isCursedMannequinInHand({ id: "cursed_mannequin_f", type: "equipment" }),
    ).toBe(true);
    expect(
      isCursedMannequinInHand({ id: "mannequin_f", type: "equipment" }),
    ).toBe(false);
    expect(isCursedMannequinInHand(undefined)).toBe(false);
  });
});

describe("getCursesNextChange", () => {
  it("sets no timer with no cursed mannequin", () => {
    expect(getCursesNextChange([])(0)).toBe(Infinity);
  });

  it("waits for the next eyes of the mannequin, and sets no timer for a mannequin that faces away, which shows none", () => {
    const front = getCursesNextChange([toClockMannequin(cursedIn(0))]);
    const back = getCursesNextChange([toClockMannequin(cursedIn(2))]);

    expect(front(0)).toBe(getUpdateTime(eyesStart));
    expect(back(0)).toBe(Infinity);
  });

  it("changes at each change of the eyes, and the look stays the same between the changes, however often the map draws", () => {
    const mannequin = cursedIn(0);
    const nextChange = getCursesNextChange([toClockMannequin(mannequin)]);
    const start = getUpdateTime(eyesStart);
    const end = getUpdateTime(getCurseAct(tile, start)?.end ?? 0);
    let changes = 0;

    expect(nextChange(start - 1)).toBe(start);

    for (let time = start; time < end; time = nextChange(time)) {
      const next = nextChange(time);

      for (let between = time + 1; between < next; between += 1) {
        expect(lookAt(mannequin, between)).toBe(lookAt(mannequin, time));
      }
      expect(lookAt(mannequin, next)).not.toBe(lookAt(mannequin, time));
      changes += 1;
    }

    expect(lookAt(mannequin, end)).toBe(lookAt(mannequin, start - 1));
    expect(changes).toBeGreaterThan(1);
  });

  // On the tile at 10, 20, the game shakes the mannequin at 474 and 1337 ten
  // minutes, between the eyes at 12 and 3431.
  it("draws nothing again for a shake of the game, and goes from the end of the eyes to the next eyes", () => {
    const nextChange = getCursesNextChange([toClockMannequin(cursedIn(0))]);
    const firstEnd = getUpdateTime(
      getCurseAct(tile, getUpdateTime(eyesStart))?.end ?? 0,
    );
    const nextEyes = getUpdateTime(3431 * updatesPerTenMinutes);

    expect(eyesStart).toBe(12 * updatesPerTenMinutes);
    [474, 1337].forEach((tenMinutes) => {
      const shake = getUpdateTime(tenMinutes * updatesPerTenMinutes);

      expect(nextChange(shake - 1)).toBe(nextEyes);
      expect(nextChange(shake)).toBe(nextEyes);
    });
    expect(nextChange(firstEnd)).toBe(nextEyes);
  });
});
