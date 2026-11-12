// SV › Objects.CrabPot.draw: the pot is sin(time / 500 + 64 × column) × 8 + 8
// world pixels lower, cut to whole world pixels. A canvas pixel is 4 world
// pixels.
const bobTimeScale = 500;
const bobColumnPhase = 64;
const bobHalfHeight = 8;
const bobHeight = 16;
const screenPixels = 4;
const turn = 2 * Math.PI;
const topAngle = (3 * Math.PI) / 2;

// column is the tile column, which sets the time of the bob, and top is the
// top of the pot with no bob, which can have a fraction.
export interface IBobbingPot {
  column: number;
  top: number;
}

const getBobAngle = (column: number, time: number) =>
  time / bobTimeScale + column * bobColumnPhase;

// The bob before the game cuts it to whole world pixels.
export const getExactBob = (column: number, time: number) =>
  Math.sin(getBobAngle(column, time)) * bobHalfHeight + bobHalfHeight;

export function getCrabPotBob(column: number, time: number) {
  return Math.trunc(getExactBob(column, time));
}

// The pot gets to the top of its bob, a bob of 0, 1 time in each turn of the
// sine. The top of the turn that getBobTurn gives is at or before the time.
export const getBobTurn = (column: number, time: number) =>
  Math.floor((getBobAngle(column, time) - topAngle) / turn);

export const getBobTopTime = (column: number, bobTurn: number) =>
  (topAngle + bobTurn * turn - column * bobColumnPhase) * bobTimeScale;

// The canvas has 1 pixel for each sprite pixel, so the pot goes on whole
// pixels.
export const getPotTop = (top: number, bob: number) =>
  Math.round(top + bob / screenPixels);

// The bobs where the pot gets to the next canvas pixel.
function getPixelSteps(top: number) {
  return Array.from({ length: bobHeight - 1 }, (_, i) => i + 1).filter(
    (bob) => getPotTop(top, bob) !== getPotTop(top, bob - 1),
  );
}

// More than 0 and at most 1 turn.
function getAngleTo(sine: number, angle: number) {
  const first = Math.asin(sine);

  return Math.min(
    ...[first, Math.PI - first].map((target) => {
      const ahead = (((target - angle) % turn) + turn) % turn;

      return ahead === 0 ? turn : ahead;
    }),
  );
}

// The time when the pot next gets to another canvas pixel. It can have a
// fraction.
export function getNextBobStep({ column, top }: IBobbingPot, time: number) {
  const angle = getBobAngle(column, time);

  return Math.min(
    ...getPixelSteps(top).map(
      (bob) =>
        time +
        getAngleTo((bob - bobHalfHeight) / bobHalfHeight, angle) * bobTimeScale,
    ),
  );
}
