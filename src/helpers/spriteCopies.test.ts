import { mockTintCanvas } from "../__mocks__/testTint";
import { getFrameColour, type TRgb } from "./prismaticColour";
import { getTintedSource } from "./prismaticSprites";
import { getSpriteCopy, maxCopiesPerSprite } from "./spriteCopies";

const mask: TSpriteRect = [8, 16, 8, 8];
const otherMask: TSpriteRect = [16, 16, 8, 8];
const placedDye: TRgb = [40, 160, 200];

const sliderColour = (step: number): TRgb => [
  step % 256,
  0,
  Math.floor(step / 256),
];

const range = (length: number) => Array.from({ length }, (_, index) => index);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getSpriteCopy", () => {
  it("keeps only the copies of a sprite that were used last, so a drag of the dye sliders does not grow it without end", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const copyOf = (step: number) =>
      getSpriteCopy(image, mask, `step ${step}`, vi.fn()).image;
    const steps = range(maxCopiesPerSprite + 10);
    const copies = steps.map(copyOf);
    const kept = steps.slice(10);

    expect(getContext).toHaveBeenCalledTimes(steps.length);
    expect(kept.every((step) => copyOf(step) === copies[step])).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(steps.length);
    expect(copyOf(0) === copies[0]).toBe(false);
    expect(getContext).toHaveBeenCalledTimes(steps.length + 1);
  });

  it("keeps the copy of a placed dyed piece, which the map draws in each frame, while a drag makes many new colours", () => {
    const image = document.createElement("canvas");
    const { context } = mockTintCanvas();
    const placed = getTintedSource(image, mask, placedDye).image;
    const steps = range(maxCopiesPerSprite * 4);
    const isPlacedKept = steps.map((step) => {
      const kept = getTintedSource(image, mask, placedDye).image === placed;

      getTintedSource(image, mask, sliderColour(step));

      return kept;
    });

    expect(isPlacedKept.every(Boolean)).toBe(true);
    expect(context.putImageData).toHaveBeenCalledTimes(1 + steps.length);
  });

  it("keeps the copies of each sprite apart, so a drag on 1 sprite takes no copy of another", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const placed = getTintedSource(image, otherMask, placedDye).image;

    range(maxCopiesPerSprite * 2).forEach((step) => {
      getTintedSource(image, mask, sliderColour(step));
    });
    getContext.mockClear();

    expect(getTintedSource(image, otherMask, placedDye).image).toBe(placed);
    expect(getContext).not.toHaveBeenCalled();
  });

  it("keeps all the frames of the prismatic loop of a sprite, so a prismatic piece tints each frame once", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const loop = range(90).map(getFrameColour);
    const tintLoop = () =>
      loop.map((colour) => getTintedSource(image, mask, colour).image);
    const first = tintLoop();
    const second = tintLoop();
    const colours = new Set(loop.map((colour) => colour.join()));

    expect(second.every((copy, frame) => copy === first[frame])).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(colours.size);
  });
});
