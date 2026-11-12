// The game updates 60 times a second, and each update takes its whole
// milliseconds, 16, from a timer.
const updatesPerSecond = 60;
const updateStep = Math.trunc(1000 / updatesPerSecond);

// SV › Game1.UpdateGameClock adds 16 on each update, and passes 10 minutes
// when the sum is over 7000 (Game1.realMilliSecondsPerGameTenMinutes).
const tenMinuteMs = 7000;
export const updatesPerTenMinutes = Math.floor(tenMinuteMs / updateStep) + 1;

// SV › Objects.Mannequin.minutesElapsed: each 10 minutes, a cursed mannequin
// acts at a chance of 0.001. By day, it then turns to face away from the
// farmer or shows its eyes for 2500 ms, at 0.33 each, or shakes, at 0.34. The
// plan has no time of day and no farmer, so a mannequin acts as by day, and an
// act that turns it changes nothing.
const actChance = 0.001;
const lookChance = 0.66;
const turnChance = 0.5;
const eyesMs = 2500;

// About a day, so that a look for the next act stays short.
const maxTenMinutesAhead = 12_000;

const actSalt = 0x2f6b8d31;

// The eyes show from the update start to the update before end.
interface ICurseAct {
  end: number;
  start: number;
}

export const getUpdate = (time: number) =>
  Math.floor((time * updatesPerSecond) / 1000);

// The first whole millisecond of the update.
export const getUpdateTime = (update: number) =>
  Math.ceil((update * 1000) / updatesPerSecond);

function mix(value: number) {
  const hash = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  const mixed = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);

  return mixed ^ (mixed >>> 16);
}

// The game rolls Game1.random, and the plan has no roll, so a hash of the tile
// and the time stands in for each roll, at the same chances. The look then
// stays the same on each draw and after a reload.
const getSeed = ({ x, y }: IFarmTile, salt: number, value: number) =>
  mix(mix(mix(x + salt) ^ y) ^ value);

const getRoll = (seed: number, index: number) =>
  (mix(seed + index) >>> 0) / 2 ** 32;

// The update that passes the 10 minutes sets the timer and takes 16 from it,
// and the game draws the act on each update while the timer is over 0
// (SV › Objects.Mannequin.updateWhenCurrentLocation,
// Object.updateWhenCurrentLocation).
const getShownUpdates = (timerMs: number) =>
  Math.ceil(timerMs / updateStep) - 1;

// The clock passes the first 10 minutes after it starts, so the still map, at
// time 0, shows no act.
function getActOf(tile: IFarmTile, tenMinutes: number): ICurseAct | undefined {
  const seed = getSeed(tile, actSalt, tenMinutes);

  if (tenMinutes < 1 || getRoll(seed, 0) >= actChance) {
    return undefined;
  }

  // The game shakes the mannequin by 1 world pixel, ¼ of a pixel of the
  // canvas, which the canvas cannot show (SV › Object.draw).
  const isShake = getRoll(seed, 1) >= lookChance;

  if (isShake || getRoll(seed, 2) < turnChance) {
    return undefined;
  }

  const start = tenMinutes * updatesPerTenMinutes;

  return { end: start + getShownUpdates(eyesMs), start };
}

// An act ends before the next 10 minutes, so only the act of the last 10
// minutes can show.
export function getCurseAct(tile: IFarmTile, time: number) {
  const update = getUpdate(time);
  const act = getActOf(tile, Math.floor(update / updatesPerTenMinutes));

  return act !== undefined && update < act.end ? act : undefined;
}

// The update when the next act starts after the time. With no act in about a
// day, it is the update when the look goes on.
export function getNextCurseStart(tile: IFarmTile, time: number) {
  const first = Math.floor(getUpdate(time) / updatesPerTenMinutes) + 1;

  for (let at = first; at < first + maxTenMinutesAhead; at += 1) {
    const act = getActOf(tile, at);

    if (act !== undefined) {
      return act.start;
    }
  }

  return (first + maxTenMinutesAhead) * updatesPerTenMinutes;
}
