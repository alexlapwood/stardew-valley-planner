import { drawSprite } from "./atlas";
import { getFenceTorchPoint, getHeldTorch, getTorchPoint } from "./heldTorch";
import { findHeldIn } from "./holderFinds";
import { getItemSkin } from "./items";
import { getFenceSum } from "./renderFences";
import type { TSortedPlace } from "./renderSorted";
import { renderTorchAt } from "./renderTorch";
import {
  findPart,
  getPartPiece,
  getSprinklerPart,
  getSprinklerTorch,
} from "./sprinklerParts";
import type { ISpriteTarget } from "./sprites";

// fenceMap gives the fences that each fence joins to. holders are the things
// as they show, with the holder of the held thing. time is the time of the
// map clock, and with no time, a flame is still.
export interface IHeldScene {
  date: number;
  drawn?: IFarmItems<TFarmItem[]>;
  fenceMap?: string[][];
  hand?: IFarmItems<TFarmItem[]>;
  holders?: IFarmItems<TFarmItem[]>;
  time?: number;
}

// The part that the sprinkler holds on the date gives the place of its torch
// (SV › Object.draw).
function getTorchPlace(
  sprinkler: IInstalledEquipment,
  { date, holders }: IHeldScene,
) {
  const held =
    holders === undefined ? [] : findHeldIn(holders, sprinkler, date);

  return getSprinklerTorch(sprinkler, findPart(sprinkler, held));
}

export function renderOnSprinkler(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  sprinkler: IInstalledEquipment,
  scene: IHeldScene,
) {
  const part = getSprinklerPart(sprinkler, held);

  if (part !== undefined) {
    const { offset, sprite } = getPartPiece(part, sprinkler);

    drawSprite(target, itemsImage, sprite, offset.x, offset.y);
    return;
  }

  const torch = getHeldTorch(held);
  const place = getTorchPlace(sprinkler, scene);

  if (torch !== undefined && place !== undefined) {
    const point = getTorchPoint(place.offset, sprinkler);

    renderTorchAt(target, itemsImage, torch, point, scene.time);
  }
}

export function renderOnFence(
  target: ISpriteTarget,
  itemsImage: CanvasImageSource,
  held: IInstalledEquipment,
  fence: IInstalledEquipment,
  { fenceMap = [], time }: IHeldScene,
) {
  const torch = getHeldTorch(held);
  const place = getItemSkin(fence.equipmentId, fence.skin)?.fence?.torch;
  const sum = getFenceSum(fence, fenceMap);

  if (torch !== undefined && place !== undefined && sum !== undefined) {
    const point = getFenceTorchPoint(place, fence, sum);

    renderTorchAt(target, itemsImage, torch, point, time);
  }
}

// The game draws the torch of a sprinkler over its part, but under the part
// that moves the torch (SV › Object.draw).
export function getSprinklerPlace(
  held: IInstalledEquipment,
  sprinkler: IInstalledEquipment,
  scene: IHeldScene,
): TSortedPlace | undefined {
  if (getHeldTorch(held) === undefined) {
    return undefined;
  }

  return getTorchPlace(sprinkler, scene)?.under === true ? "under" : "over";
}
