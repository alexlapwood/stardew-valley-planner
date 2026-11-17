import type { TAtlas } from "./atlas";
import type { IAlphaMap, TAlphaReader } from "./atlasAlpha";
import {
  getIconFit,
  type IIconLook,
  iconSlotSize,
  iconTargetSize,
  toIconLook,
} from "./iconFit";

const atlasWidth = 64;

// An atlas that is clear but for the opaque rects.
function alphaMapOf(opaque: readonly TSpriteRect[]): IAlphaMap {
  const alpha = new Uint8Array(atlasWidth * atlasWidth);

  opaque.forEach(([left, top, width, height]) => {
    for (let y = top; y < top + height; y += 1) {
      alpha.fill(255, y * atlasWidth + left, y * atlasWidth + left + width);
    }
  });

  return { alpha, height: atlasWidth, width: atlasWidth };
}

const readerOf =
  (opaque: readonly TSpriteRect[]): TAlphaReader =>
  (atlas: TAtlas) =>
    atlas === "items" ? alphaMapOf(opaque) : undefined;

const noAtlas: TAlphaReader = () => undefined;

const look = (rect: TSpriteRect) => toIconLook("items", rect);

// The size of the visible box in the slot, and its top-left.
function drawnBox(
  looks: readonly IIconLook[],
  shown: IIconLook,
  readAlpha: TAlphaReader,
  [x, y, width, height]: TSpriteRect,
) {
  const { left, scale, top } = getIconFit(looks, shown, readAlpha);

  return {
    left: left + x * scale,
    size: [width * scale, height * scale],
    top: top + y * scale,
  };
}

describe("the fit of an icon in the side panel slot", () => {
  it.each([
    ["an 8 px shirt", [0, 0, 8, 8], [0, 0, 8, 8], 4],
    ["a 12 px box in a 16 px sprite", [0, 0, 16, 16], [2, 2, 12, 12], 2],
    ["a 2 px box in a 16 px sprite", [0, 0, 16, 16], [7, 7, 2, 2], 7],
  ] satisfies [string, TSpriteRect, TSpriteRect, number][])(
    "draws %s at its own size, in the middle of the slot",
    (_, rect, visible, edge) => {
      const icon = look(rect);

      expect(drawnBox([icon], icon, readerOf([visible]), visible)).toEqual({
        left: edge,
        size: [visible[2], visible[3]],
        top: edge,
      });
    },
  );

  it("grows a 16 x 32 sprite with 17 px of visible pixels at the bottom, as the Campfire, from half its slot to the target size", () => {
    const campfire = look([0, 0, 16, 32]);
    const visible: TSpriteRect = [0, 15, 16, 17];
    const { size, top } = drawnBox(
      [campfire],
      campfire,
      readerOf([visible]),
      visible,
    );

    expect(size[1]).toBeCloseTo(iconTargetSize);
    expect(size[1]).toBeGreaterThan(17 / 2);
    expect(top).toBeCloseTo((iconSlotSize - iconTargetSize) / 2);
    expect(iconTargetSize).toBeLessThan(iconSlotSize);
  });

  it.each([
    ["all of", [0, 0, 16, 16]],
    ["15 px of", [0, 0, 15, 15]],
  ] satisfies [string, TSpriteRect][])(
    "keeps a 16 px icon that fills %s its slot at its own size",
    (_, visible) => {
      const icon = look([0, 0, 16, 16]);

      expect(getIconFit([icon], icon, readerOf([visible])).scale).toBe(1);
    },
  );

  it("never draws an icon smaller than when it was only shrunk to fit the slot", () => {
    const tall = look([0, 0, 16, 32]);

    expect(getIconFit([tall], tall, readerOf([[0, 0, 16, 32]])).scale).toBe(
      0.5,
    );
  });

  it("gives every skin of a row the box of all of their visible pixels, so the icon keeps its size", () => {
    const small = look([0, 0, 32, 32]);
    const big = look([32, 0, 32, 32]);
    const readAlpha = readerOf([
      [8, 8, 16, 16],
      [34, 4, 20, 20],
    ]);
    const smallFit = getIconFit([small, big], small, readAlpha);

    expect(getIconFit([small, big], big, readAlpha)).toEqual(smallFit);
    expect(smallFit.scale).toBe(iconTargetSize / 22);
  });

  it("gives a turn of another size its own box", () => {
    const front = look([0, 0, 32, 16]);
    const side = look([32, 0, 16, 32]);
    const readAlpha = readerOf([
      [0, 0, 16, 8],
      [32, 0, 16, 32],
    ]);

    expect(getIconFit([front, side], front, readAlpha).scale).toBe(
      iconTargetSize / 16,
    );
    expect(getIconFit([front, side], side, readAlpha).scale).toBe(0.5);
  });

  it("takes in the layers under the sprite, from their place in the look", () => {
    const icon = toIconLook(
      "items",
      [0, 0, 8, 8],
      [{ atlas: "items", dx: 8, dy: 0, rect: [16, 0, 8, 8] }],
    );
    const readAlpha = readerOf([
      [0, 0, 8, 8],
      [16, 0, 8, 8],
    ]);

    expect(getIconFit([icon], icon, readAlpha)).toEqual({
      left: 0,
      scale: 1,
      top: 4,
    });
  });

  it.each([
    ["with no atlas to read", noAtlas],
    ["with no visible pixel", readerOf([])],
  ])("fits the whole sprite %s", (_, readAlpha) => {
    const shirt = look([0, 0, 8, 8]);

    expect(getIconFit([shirt], shirt, readAlpha)).toEqual({
      left: 4,
      scale: 1,
      top: 4,
    });
  });
});
