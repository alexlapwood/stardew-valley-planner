import { isOnDay } from "./daySpan";
import { forEachFarmItem } from "./farm";
import { getHeldTorch } from "./heldTorch";
import { getDefaultSkin, getItemSkin } from "./items";
import type { TNextChange } from "./mapFrames";
import { getShownDays, type IPlanThings } from "./shownDays";
import { getAnimationFrame, getAnimationNextChange } from "./spriteAnimation";

type TFlameThing = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export function getFlame({ equipmentId, skin }: TFlameThing) {
  return getItemSkin(equipmentId, skin)?.flame;
}

function toAnimation({ frameMs, frames }: IItemFlame): ISpriteAnimation {
  return { frameDuration: frameMs, frames };
}

// All the flames use the time of the map clock, so they change frame
// together. The canvas has 1 pixel for each sprite pixel, so the flame goes
// on whole pixels.
export function getFlamePiece(flame: IItemFlame, time: number): ISpritePiece {
  const [x, y] = flame.offset;

  return {
    offset: { x: Math.round(x), y: Math.round(y) },
    sprite: getAnimationFrame(toAnimation(flame), time),
  };
}

export function getFlamesNextChange(
  flames: readonly IItemFlame[],
): TNextChange {
  const animations = [...new Set(flames)].map(toAnimation);

  return (time) =>
    Math.min(
      ...animations.map((animation) => getAnimationNextChange(animation, time)),
    );
}

const getGroundTorchFlame = ({ equipmentId, skin }: TFlameThing) =>
  getItemSkin(equipmentId, skin)?.torch?.flame;

// A table draws a torch that it holds with no flame (renderHeld), and a
// sprinkler and a fence draw the torch in their torch slot with the flame of
// a held torch (heldTorch). A torch object on the ground has its own flame
// (renderEquipment).
export function getThingFlame(
  piece: Pick<IInstalledEquipment, "equipmentId" | "skin" | "slot">,
) {
  if (piece.slot === undefined) {
    return getFlame(piece) ?? getGroundTorchFlame(piece);
  }

  return piece.slot === "torch" ? getHeldTorch(piece)?.flame : undefined;
}

// The flames of the torches that show on the date.
export function getShownFlames(plan: IPlanThings, date: number) {
  const flames = new Set<IItemFlame>();

  forEachFarmItem(plan.currentEquipment, (piece) => {
    const flame = getThingFlame(piece);

    if (flame !== undefined && isOnDay(getShownDays(plan, piece), date)) {
      flames.add(flame);
    }
  });

  return [...flames];
}

// The flame that the item in hand can show, on the ground or in a holder.
export function getItemFlame(item: ISelectedItem | undefined) {
  if (item?.type !== "equipment") {
    return undefined;
  }

  const thing = {
    equipmentId: item.id,
    skin: item.skin ?? getDefaultSkin(item.id),
  };

  return (
    getFlame(thing) ?? getGroundTorchFlame(thing) ?? getHeldTorch(thing)?.flame
  );
}
