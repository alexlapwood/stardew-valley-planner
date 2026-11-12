import type { IDisplayBox } from "./displayedItems";
import { getItemSkin } from "./items";
import { getAnimationFrame } from "./spriteAnimation";

type TSkinned = Pick<IInstalledEquipment, "equipmentId" | "skin">;

export interface IHeldTorchPieces {
  flame: { box: IDisplayBox; sprite: TSpriteRect };
  stick: ISpritePiece;
}

const tileSize = 16;

export const getHeldTorch = ({ equipmentId, skin }: TSkinned) =>
  getItemSkin(equipmentId, skin)?.heldTorch;

export const isHeldTorch = (thing: TSkinned) =>
  getHeldTorch(thing) !== undefined;

// All the flames use the time of the map clock, so they change frame
// together (torchFlame). The canvas has 1 pixel for each sprite pixel, so the
// pieces go on whole pixels, and the flame in a box of whole pixels at its
// scale. point is from the top-left pixel of the canvas.
export function getHeldTorchPieces(
  { flame, flameScale, stick, stickOffset }: IHeldTorch,
  [x, y]: TPixelOffset,
  time: number,
): IHeldTorchPieces {
  const sprite = getAnimationFrame(
    { frameDuration: flame.frameMs, frames: flame.frames },
    time,
  );
  const [, , width, height] = sprite;

  return {
    flame: {
      box: {
        height: Math.round(height * flameScale),
        width: Math.round(width * flameScale),
        x: Math.round(x + flame.offset[0]),
        y: Math.round(y + flame.offset[1]),
      },
      sprite,
    },
    stick: {
      offset: {
        x: Math.round(x + stickOffset[0]),
        y: Math.round(y + stickOffset[1]),
      },
      sprite: stick,
    },
  };
}

export const getTorchPoint = (
  [dx, dy]: TPixelOffset,
  { x, y }: IFarmTile,
): TPixelOffset => [x * tileSize + dx, y * tileSize + dy];

// sum is the neighbour sum of the fence (renderFences).
export function getFenceTorchPoint(
  { offset: [dx, dy], xBySum }: IFenceTorch,
  tile: IFarmTile,
  sum: string,
) {
  return getTorchPoint([xBySum[sum] ?? dx, dy], tile);
}
