import { getBobTopTime, getBobTurn, getExactBob } from "./crabPotBob";
import type { IDisplayBox } from "./displayedItems";
import { getCrabPotOffset } from "./farmWater";
import { getItemSkin } from "./items";

// SV › Objects.CrabPot.draw starts a splash when the bob, a 32-bit float, is
// at most 0.001 world pixels.
const splashBob = Math.fround(0.001);

// The game updates 60 times a second and draws after each update. A sprite
// adds the whole milliseconds of an update to the timer of its frame
// (SV › TemporaryAnimatedSprite.update).
const updatesPerSecond = 60;
const frameTimerStep = Math.trunc(1000 / updatesPerSecond);

const tileSize = 16;

export interface ISplashLook {
  alpha: number;
  box: IDisplayBox;
  flipped: boolean;
  sprite: TSpriteRect;
}

type TSplashThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export const getCrabPotSplash = ({ equipmentId, skin }: TSplashThing) =>
  getItemSkin(equipmentId, skin)?.splash;

const getUpdate = (time: number) =>
  Math.floor((time * updatesPerSecond) / 1000);

const getUpdateTime = (update: number) => (update * 1000) / updatesPerSecond;

// The bob is at most 0.001 for 7.9 ms each side of the top, which is less
// than half the time between 2 updates. So only the update nearest the top
// can start the splash, and at some tops no update is close enough.
function getStartUpdate(column: number, bobTurn: number) {
  const top = getBobTopTime(column, bobTurn);
  const update = Math.round((top * updatesPerSecond) / 1000);
  const bob = Math.fround(getExactBob(column, getUpdateTime(update)));

  return bob <= splashBob ? update : undefined;
}

// The game takes the splash away on the update when the timer passes the end
// of the last frame, or when the alpha gets to 0
// (SV › TemporaryAnimatedSprite.update).
function getLifeUpdates({ alphaFade, frameMs, frames }: IItemSplash) {
  return Math.min(
    Math.floor((frames.length * frameMs) / frameTimerStep) + 1,
    Math.ceil(1 / alphaFade),
  );
}

// age is the number of updates since the splash started. The top of the last
// turn has the only splash that can show, because a turn is longer than a
// splash.
function getSplashAt(splash: IItemSplash, column: number, time: number) {
  const now = getUpdate(time);
  const bobTurn = getBobTurn(column, getUpdateTime(now + 0.5));
  const start = getStartUpdate(column, bobTurn);
  const age = start === undefined ? Infinity : now - start;

  return { age, bobTurn, isShown: age < getLifeUpdates(splash), now };
}

// The frame moves on when its timer passes frameMs.
const getFrameIndex = ({ frameMs }: IItemSplash, age: number) =>
  Math.max(0, Math.ceil((age * frameTimerStep) / frameMs) - 1);

// The canvas has 1 pixel for each game pixel, so the splash goes in a box of
// whole pixels at its scale, from its top-left.
function getSizeAt(splash: IItemSplash, age: number) {
  const [, , width, height] = splash.frames[getFrameIndex(splash, age)];
  const scale = splash.scale + splash.scaleChange * age;

  return {
    height: Math.round(height * scale),
    width: Math.round(width * scale),
  };
}

// The game flips each splash at random. The map can draw a time again, so the
// flip comes from the pot and the turn of its bob.
function isFlipped({ x, y }: IFarmTile, bobTurn: number) {
  const hash = Math.imul(
    Math.imul(x, 73_856_093) ^
      Math.imul(y, 19_349_663) ^
      Math.imul(bobTurn, 83_492_791),
    0x5b_d1_e9_95,
  );

  return (hash & 0x1_00_00) !== 0;
}

export function getSplashLook(
  splash: IItemSplash,
  pot: IFarmTile,
  water: IFarmWater,
  time: number,
): ISplashLook | undefined {
  const { age, bobTurn, isShown } = getSplashAt(splash, pot.x, time);

  if (!isShown) {
    return undefined;
  }

  const [dx, dy] = getCrabPotOffset(water, pot);
  const [offsetX, offsetY] = splash.offset;

  return {
    alpha: 1 - splash.alphaFade * age,
    box: {
      ...getSizeAt(splash, age),
      x: Math.round(pot.x * tileSize + dx + offsetX),
      y: Math.round(pot.y * tileSize + dy + offsetY),
    },
    flipped: isFlipped(pot, bobTurn),
    sprite: splash.frames[getFrameIndex(splash, age)],
  };
}

function getStep(splash: IItemSplash, age: number) {
  const { height, width } = getSizeAt(splash, age);

  return `${getFrameIndex(splash, age)} ${width} ${height}`;
}

function getNextStepAge(splash: IItemSplash, age: number) {
  const life = getLifeUpdates(splash);
  const step = getStep(splash, age);
  let next = age + 1;

  while (next < life && getStep(splash, next) === step) {
    next += 1;
  }

  return next;
}

// The game fades the splash on each update. The map draws it again only when
// its frame or the size of its box changes, with the alpha of that time, so a
// splash adds a few frames to the map, not 1 for each update. The time is the
// first whole millisecond of the update.
export function getSplashNextChange(
  splash: IItemSplash,
  column: number,
  time: number,
) {
  const { age, bobTurn, isShown, now } = getSplashAt(splash, column, time);
  const next = isShown
    ? now - age + getNextStepAge(splash, age)
    : (getStartUpdate(column, bobTurn + 1) ??
      getStartUpdate(column, bobTurn + 2));

  return next === undefined ? Infinity : Math.ceil(getUpdateTime(next));
}
