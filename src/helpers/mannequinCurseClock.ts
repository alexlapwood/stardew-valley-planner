import { isOnDay } from "./daySpan";
import { forEachFarmItem } from "./farm";
import { getDefaultSkin } from "./items";
import {
  getCurseAct,
  getNextCurseStart,
  getUpdateTime,
} from "./mannequinCurse";
import {
  getMannequinCurse,
  getMannequinTurn,
  toEyesAnimation,
} from "./mannequinLook";
import { noChange, type TNextChange } from "./mapFrames";
import { getShownDays, type IPlanThings } from "./shownDays";
import { getAnimationFrame, getAnimationNextChange } from "./spriteAnimation";

type TMannequinThing = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "slot" | "turn" | "x" | "y"
>;

// eyes are the frames of the eyes that the mannequin shows in its turn, and
// it shows none when it faces away.
export interface IClockMannequin {
  eyes?: ISpriteAnimation;
  tile: IFarmTile;
}

export const isCursedMannequin = (thing: TMannequinThing) =>
  thing.slot === undefined && getMannequinCurse(thing) !== undefined;

export function toClockMannequin(mannequin: TMannequinThing): IClockMannequin {
  const curse = getMannequinCurse(mannequin);
  const tile = { x: mannequin.x, y: mannequin.y };

  return curse === undefined || getMannequinTurn(mannequin)?.eyes === undefined
    ? { tile }
    : { eyes: toEyesAnimation(curse), tile };
}

export function getShownCursedMannequins(plan: IPlanThings, date: number) {
  const mannequins: IClockMannequin[] = [];

  forEachFarmItem<IInstalledEquipment>(plan.currentEquipment, (piece) => {
    if (isCursedMannequin(piece) && isOnDay(getShownDays(plan, piece), date)) {
      mannequins.push(toClockMannequin(piece));
    }
  });

  return mannequins;
}

export function isCursedMannequinInHand(item: ISelectedItem | undefined) {
  return (
    item?.type === "equipment" &&
    getMannequinCurse({
      equipmentId: item.id,
      skin: item.skin ?? getDefaultSkin(item.id),
    }) !== undefined
  );
}

const isSameFrame = ([ax, ay]: TSpriteRect, [bx, by]: TSpriteRect) =>
  ax === bx && ay === by;

// Many frames of the eyes are the same, so the next change is the next frame
// that is not.
function getNextEyesChange(eyes: ISpriteAnimation, time: number) {
  const frame = getAnimationFrame(eyes, time);
  let next = getAnimationNextChange(eyes, time);

  for (
    let step = 1;
    step < eyes.frames.length &&
    isSameFrame(getAnimationFrame(eyes, next), frame);
    step += 1
  ) {
    next = getAnimationNextChange(eyes, next);
  }

  return next;
}

function getNextChangeOf({ eyes, tile }: IClockMannequin, time: number) {
  if (eyes === undefined) {
    return Infinity;
  }

  const act = getCurseAct(tile, time);

  return act === undefined
    ? getUpdateTime(getNextCurseStart(tile, time))
    : Math.min(getNextEyesChange(eyes, time), getUpdateTime(act.end));
}

// The look of a cursed mannequin changes only when its eyes show, change and
// go (mannequinCurse).
export function getCursesNextChange(
  mannequins: readonly IClockMannequin[],
): TNextChange {
  return mannequins.length === 0
    ? noChange
    : (time) =>
        Math.min(
          ...mannequins.map((mannequin) => getNextChangeOf(mannequin, time)),
        );
}
