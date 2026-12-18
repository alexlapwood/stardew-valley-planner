import { items } from "../data/game/items.json";
import { drawSprite } from "./atlas";
import { getItemSkin } from "./items";
import type { ISpriteTarget } from "./sprites";

function getFenceSkin(skin: string | undefined) {
  return skin === undefined ? undefined : getItemSkin("fence", skin)?.fence;
}

// SV › Fence.countsForDrawing: a gate joins to every fence, but no fence
// joins to a gate.
function isJoined(skin: string, fence: IFenceSkin, neighbour?: string) {
  const neighbourFence = getFenceSkin(neighbour);

  if (neighbourFence === undefined || neighbourFence.gate) {
    return false;
  }

  return fence.gate || neighbour === skin;
}

function getNeighbourSum(
  drawing: IFenceDrawing,
  fenceMap: string[][],
  installedFence: IInstalledEquipment,
  fence: IFenceSkin,
) {
  const { skin, x, y } = installedFence;
  const { neighbours } = drawing;

  return (
    neighbours.n * +isJoined(skin, fence, fenceMap[x]?.[y - 1]) +
    neighbours.e * +isJoined(skin, fence, fenceMap[x + 1]?.[y]) +
    neighbours.s * +isJoined(skin, fence, fenceMap[x]?.[y + 1]) +
    neighbours.w * +isJoined(skin, fence, fenceMap[x - 1]?.[y])
  );
}

// The game picks the look of a fence, and the place of its torch, by this sum
// (SV › Fence.getDrawSum).
export function getFenceSum(
  installedFence: IInstalledEquipment,
  fenceMap: string[][],
) {
  const { fenceDrawing: drawing } = items.fence;
  const fence = getFenceSkin(installedFence.skin);

  return drawing === undefined || fence === undefined
    ? undefined
    : String(getNeighbourSum(drawing, fenceMap, installedFence, fence));
}

function getCellRect(
  drawing: IFenceDrawing,
  block: TSpriteRect,
  cell: number,
): TSpriteRect {
  return [
    block[0] + (cell % drawing.columns) * drawing.cellWidth,
    block[1] + Math.floor(cell / drawing.columns) * drawing.cellHeight,
    drawing.cellWidth,
    drawing.cellHeight,
  ];
}

export function renderFenceToContext(
  target: ISpriteTarget,
  fenceImage: CanvasImageSource,
  installedFence: IInstalledEquipment,
  fenceMap: string[][],
) {
  const { fenceDrawing: drawing } = items.fence;
  const fence = getFenceSkin(installedFence.skin);
  const sum = getFenceSum(installedFence, fenceMap);

  if (drawing === undefined || fence === undefined || sum === undefined) {
    return;
  }

  const tileX = installedFence.x * 16;
  const tileY = installedFence.y * 16;
  const gateParts = fence.gate ? drawing.gate.partsBySum[sum] : undefined;

  if (gateParts !== undefined) {
    gateParts.forEach(({ closed, offset }) => {
      const [x, y, width, height] = closed;

      drawSprite(
        target,
        fenceImage,
        [fence.block[0] + x, fence.block[1] + y, width, height],
        tileX + offset[0],
        tileY + offset[1],
      );
    });

    return;
  }

  const cell = fence.gate
    ? drawing.gate.otherCell
    : (drawing.drawGuide[sum] ?? drawing.drawGuide["0"] ?? 0);

  drawSprite(
    target,
    fenceImage,
    getCellRect(drawing, fence.block, cell),
    tileX + drawing.cellOffset[0],
    tileY + drawing.cellOffset[1],
  );
}
