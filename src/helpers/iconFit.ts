import type { TAtlas } from "./atlas";
import type { TAlphaReader } from "./atlasAlpha";
import { getOpaqueBox, type IBox, joinBoxes } from "./opaqueBox";

// dx and dy are from the top-left of the look.
export interface IIconLayer {
  atlas: TAtlas;
  dx: number;
  dy: number;
  rect: TSpriteRect;
}

// A look draws its layers in order, and has the size of its sprite.
export interface IIconLook {
  height: number;
  layers: readonly IIconLayer[];
  width: number;
}

// left and top put the top-left of the look in the slot, before its scale.
export interface IIconFit {
  left: number;
  scale: number;
  top: number;
}

export const iconSlotSize = 16;

// The median longest visible side of the panel icons that filled more than
// 3/4 of the slot before the icons were trimmed. The shirts are not in it,
// because the panel grew them to fill all of the slot.
export const iconTargetSize = 15;

export function toIconLook(
  atlas: TAtlas,
  rect: TSpriteRect,
  under: readonly IIconLayer[] = [],
): IIconLook {
  return {
    height: rect[3],
    layers: [...under, { atlas, dx: 0, dy: 0, rect }],
    width: rect[2],
  };
}

function getLayerBoxes(
  readAlpha: TAlphaReader,
  { atlas, dx, dy, rect }: IIconLayer,
): IBox[] {
  const map = readAlpha(atlas);
  const box =
    map === undefined
      ? { height: rect[3], width: rect[2], x: 0, y: 0 }
      : getOpaqueBox(map, rect);

  return box === undefined ? [] : [{ ...box, x: box.x + dx, y: box.y + dy }];
}

// All the looks of a row that have the size of the shown look share 1 box, so
// the icon keeps its size when the row shows another skin, season or turn. A
// turn of another size, such as the side of a bench, has its own box. With no
// atlas to read, the box is the whole sprite.
export function getVisibleBox(
  looks: readonly IIconLook[],
  shown: IIconLook,
  readAlpha: TAlphaReader,
): IBox {
  const sameSize = looks.filter(
    ({ height, width }) => width === shown.width && height === shown.height,
  );

  return (
    joinBoxes(
      [shown, ...sameSize].flatMap(({ layers }) =>
        layers.flatMap((layer) => getLayerBoxes(readAlpha, layer)),
      ),
    ) ?? { height: shown.height, width: shown.width, x: 0, y: 0 }
  );
}

// No icon is bigger than its pixels in the atlas, so that a small sprite, such
// as a shirt or a piece of ore, does not look too big next to the others. A
// bigger sprite shrinks to the target size, but not smaller than when the
// panel only shrank it to fit the slot, and no box is bigger than the slot.
export function getIconScale({ height, width }: IBox, shown: IIconLook) {
  const longest = Math.max(width, height);
  const shrunk = iconSlotSize / Math.max(shown.width, shown.height);

  return Math.min(
    1,
    iconSlotSize / longest,
    Math.max(iconTargetSize / longest, shrunk),
  );
}

export function getIconFit(
  looks: readonly IIconLook[],
  shown: IIconLook,
  readAlpha: TAlphaReader,
): IIconFit {
  const box = getVisibleBox(looks, shown, readAlpha);
  const scale = getIconScale(box, shown);

  return {
    left: (iconSlotSize - box.width * scale) / 2 - box.x * scale,
    scale,
    top: (iconSlotSize - box.height * scale) / 2 - box.y * scale,
  };
}
