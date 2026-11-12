import { getBobTopTime } from "./crabPotBob";
import {
  getCrabPotSplash,
  getSplashLook,
  getSplashNextChange,
} from "./crabPotSplash";

const splash = getCrabPotSplash({ equipmentId: "crab_pot", skin: "crab_pot" });
const frames = splash?.frames ?? [];
const water: IFarmWater = {
  crabPotOffsets: [{ offset: [8, -10.5], x: 0, y: 21 }],
  tints: {},
};
const pot = { x: 0, y: 20 };

const lookAt = (time: number, tile: IFarmTile = pot) =>
  splash === undefined ? undefined : getSplashLook(splash, tile, water, time);

const nextChangeAt = (time: number) =>
  splash === undefined ? undefined : getSplashNextChange(splash, 0, time);

// The first whole millisecond of each update, 60 to a second.
const updateTime = (update: number) => Math.ceil((update * 1000) / 60);

// In column 0, the bob gets to its top at 2356.2 ms, and the update nearest it
// is update 141, at 2350 ms.
const start = 141;

describe("the splash of a crab pot", () => {
  it("is the game's splash: 8 frames of 150 ms from TileSheets/animations at scale 0.75, (4, 32) world pixels from the pot, growing 0.003 and fading 0.01 on each update (SV › CrabPot.draw)", () => {
    expect({
      ...splash,
      frames: frames.map(([, , width, height]) => [width, height]),
    }).toEqual({
      alphaFade: 0.01,
      frameMs: 150,
      frames: Array.from({ length: 8 }, () => [16, 16]),
      offset: [1, 8],
      scale: 0.75,
      scaleChange: 0.003,
    });
  });
});

describe("getSplashLook", () => {
  it("starts a splash on the update nearest the top of the bob, where the bob is at most 0.001 world pixels, with or without bait or a catch", () => {
    expect(getBobTopTime(0, 0)).toBeCloseTo(2356.19);
    expect(lookAt(updateTime(start) - 1)).toBeUndefined();
    expect(lookAt(updateTime(start))).toMatchObject({
      alpha: 1,
      box: { height: 12, width: 12, x: 1, y: 328 },
      sprite: frames[0],
    });
  });

  it("starts no splash at a top with no update close enough: the update nearest the top of turn 79 has a bob of 0.00102", () => {
    const top = getBobTopTime(0, 79);

    expect(top).toBeCloseTo(250_542.01);
    expect(lookAt(250_550)).toBeUndefined();
    expect(lookAt(top + 600)).toBeUndefined();
    expect(lookAt(updateTime(15_221))).toBeDefined();
  });

  it.each([
    [9, 0, 0.91, 12],
    [10, 1, 0.9, 12],
    [11, 1, 0.89, 13],
    [19, 2, 0.81, 13],
    [32, 3, 0.68, 14],
    [75, 7, 0.25, 16],
  ])(
    "at update %i of the splash shows frame %i at alpha %s in a box of %i pixels, on a frame timer of 16 ms for each update, from the same top-left",
    (age, frame, alpha, size) => {
      const look = lookAt(updateTime(start + age));

      expect(look?.sprite).toBe(frames[frame]);
      expect(look?.alpha).toBeCloseTo(alpha);
      expect(look?.box).toEqual({ height: size, width: size, x: 1, y: 328 });
    },
  );

  it("goes on the update when the timer passes the end of the last frame", () => {
    expect(lookAt(updateTime(start + 76))).toBeUndefined();
  });

  it("moves with the pot away from the shore", () => {
    const shorePot = { x: 0, y: 21 };

    expect(lookAt(updateTime(start), shorePot)?.box).toMatchObject({
      x: 9,
      y: Math.round(21 * 16 - 10.5 + 8),
    });
  });

  it("flips some splashes and not others, and the same splash the same way each time", () => {
    const flips = Array.from({ length: 10 }, (_, turn) => {
      const time = Math.ceil(getBobTopTime(0, turn) + 20);

      return lookAt(time)?.flipped;
    });

    expect(flips).toContain(true);
    expect(flips).toContain(false);
    expect(lookAt(updateTime(start))?.flipped).toBe(
      lookAt(updateTime(start + 40))?.flipped,
    );
  });
});

describe("getSplashNextChange", () => {
  it("changes when the splash starts, when its frame or the size of its box changes, and when it goes", () => {
    const changes = [updateTime(start)];

    while (changes.length < 20 && lookAt(changes.at(-1) ?? 0) !== undefined) {
      changes.push(nextChangeAt(changes.at(-1) ?? 0) ?? Infinity);
    }

    expect(nextChangeAt(updateTime(start) - 1)).toBe(updateTime(start));
    expect(changes).toEqual(
      [0, 10, 11, 19, 29, 32, 38, 47, 53, 57, 66, 73, 76].map((age) =>
        updateTime(start + age),
      ),
    );
  });

  it("waits for the next splash after a splash goes, past a top with no splash", () => {
    expect(nextChangeAt(updateTime(start + 76))).toBe(5500);
    expect(nextChangeAt(updateTime(14_844 + 76))).toBe(updateTime(15_221));
  });
});
