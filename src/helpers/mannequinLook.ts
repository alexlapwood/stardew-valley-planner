import { isStoredTurn } from "./furniture";
import { getItemSkin } from "./items";
import { getCurseAct } from "./mannequinCurse";
import { getAnimationFrame } from "./spriteAnimation";

type TMannequin = Pick<
  IInstalledEquipment,
  "equipmentId" | "skin" | "turn" | "x" | "y"
>;

const tileSize = 16;

export function getMannequinTurn({ equipmentId, skin, turn }: TMannequin) {
  const turns = getItemSkin(equipmentId, skin)?.turns;

  return turns?.at(isStoredTurn(equipmentId, skin, turn) ? turn : 0);
}

export const getMannequinCurse = ({
  equipmentId,
  skin,
}: Pick<IInstalledEquipment, "equipmentId" | "skin">) =>
  getItemSkin(equipmentId, skin)?.curse;

export const toEyesAnimation = ({
  eyeFrameMs,
  eyeFrames,
}: IItemCurse): ISpriteAnimation => ({
  frameDuration: eyeFrameMs,
  frames: eyeFrames,
});

// The game draws the eyes over the mannequin, under its hat and the arms of
// the stand-in farmer (SV › Objects.Mannequin.draw). All eyes take their frame
// from the time of the map clock, so they move together, as in the game.
export function getMannequinEyesPiece(
  mannequin: TMannequin,
  time: number | undefined,
): ISpritePiece | undefined {
  const curse = getMannequinCurse(mannequin);
  const turn = getMannequinTurn(mannequin);

  if (
    curse === undefined ||
    turn?.eyes === undefined ||
    time === undefined ||
    getCurseAct(mannequin, time) === undefined
  ) {
    return undefined;
  }

  const [x, y, , height] = getAnimationFrame(toEyesAnimation(curse), time);
  const [, , bodyWidth, bodyHeight] = turn.sprite;
  const {
    offset: [dx, dy],
    width,
  } = turn.eyes;

  return {
    offset: {
      x: mannequin.x * tileSize + (tileSize - bodyWidth) / 2 + dx,
      y: mannequin.y * tileSize + tileSize - bodyHeight + dy,
    },
    sprite: [x, y, width, height],
  };
}
