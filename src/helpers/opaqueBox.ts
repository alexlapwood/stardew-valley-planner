import type { IAlphaMap } from "./atlasAlpha";

export interface IBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

const boxesByMap = new WeakMap<IAlphaMap, Map<string, IBox | undefined>>();

function findOpaqueBox(
  { alpha, height, width }: IAlphaMap,
  [left, top, rectWidth, rectHeight]: TSpriteRect,
): IBox | undefined {
  let minX = rectWidth;
  let minY = rectHeight;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < rectHeight && top + y < height; y += 1) {
    for (let x = 0; x < rectWidth && left + x < width; x += 1) {
      if (alpha[(top + y) * width + left + x] > 0) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }

  return maxX < 0
    ? undefined
    : { height: maxY - minY + 1, width: maxX - minX + 1, x: minX, y: minY };
}

// The box of the pixels that are not fully clear, from the top-left of the
// rect. A rect with no such pixel has no box.
export function getOpaqueBox(map: IAlphaMap, rect: TSpriteRect) {
  const boxes = boxesByMap.get(map) ?? new Map<string, IBox | undefined>();
  const key = rect.join();

  boxesByMap.set(map, boxes);

  if (!boxes.has(key)) {
    boxes.set(key, findOpaqueBox(map, rect));
  }

  return boxes.get(key);
}

export function joinBoxes(boxes: readonly IBox[]): IBox | undefined {
  if (boxes.length === 0) {
    return undefined;
  }

  const left = Math.min(...boxes.map(({ x }) => x));
  const top = Math.min(...boxes.map(({ y }) => y));
  const right = Math.max(...boxes.map(({ width, x }) => x + width));
  const bottom = Math.max(...boxes.map(({ height, y }) => y + height));

  return { height: bottom - top, width: right - left, x: left, y: top };
}
