import { mockTintCanvas } from "../__mocks__/testTint";
import { getFrameColour, prismaticFrameMs, type TRgb } from "./prismaticColour";
import { getTintedSource } from "./prismaticSprites";
import { copyKeepMs, getSpriteCopy, maxCopiesPerSprite } from "./spriteCopies";

const mask: TSpriteRect = [8, 16, 8, 8];
const otherMask: TSpriteRect = [16, 16, 8, 8];
const placedDye: TRgb = [40, 160, 200];
const frameMs = 16;

const sliderColour = (step: number): TRgb => [
  step % 256,
  0,
  Math.floor(step / 256),
];

const range = (length: number) => Array.from({ length }, (_, index) => index);

const nextFrame = () => {
  vi.advanceTimersByTime(frameMs);
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("getSpriteCopy", () => {
  it("keeps all the copies that the screen draws in each frame, also more than the cap, while a drag makes new colours", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const onScreen = range(maxCopiesPerSprite * 2).map(sliderColour);
    const frames = range(Math.ceil((copyKeepMs * 3) / frameMs));
    const [first, ...later] = frames.map((frame) => {
      nextFrame();
      getTintedSource(image, mask, sliderColour(onScreen.length + frame));

      return onScreen.map((colour) => getTintedSource(image, mask, colour));
    });

    expect(
      later.every((drawn) =>
        drawn.every((source, index) => source.image === first?.[index]?.image),
      ),
    ).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(onScreen.length + frames.length);
  });

  it("lets go of the copies of a long drag of the dye sliders that are not used again, so the copies of a sprite do not grow without end", () => {
    const image = document.createElement("canvas");

    mockTintCanvas();

    const copyOf = (step: number) =>
      getSpriteCopy(image, mask, `step ${step}`, vi.fn()).image;
    const steps = range(maxCopiesPerSprite * 10);
    const copies = steps.map((step) => {
      nextFrame();

      return copyOf(step);
    });
    const kept = steps
      .toReversed()
      .findIndex((step) => copyOf(step) !== copies[step]);

    expect(kept).toBe(maxCopiesPerSprite);
  });

  it("keeps a copy that the screen has not used for a while, while the sprite has no more copies than the cap", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const placed = getTintedSource(image, mask, placedDye).image;

    range(maxCopiesPerSprite - 1).forEach((step) => {
      vi.advanceTimersByTime(copyKeepMs);
      getTintedSource(image, mask, sliderColour(step));
    });
    getContext.mockClear();

    expect(getTintedSource(image, mask, placedDye).image).toBe(placed);
    expect(getContext).not.toHaveBeenCalled();
  });

  it("keeps the copies of each sprite apart, so a drag on 1 sprite takes no copy of another", () => {
    const image = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const placed = getTintedSource(image, otherMask, placedDye).image;

    range(maxCopiesPerSprite * 2).forEach((step) => {
      nextFrame();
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
      loop.map((colour) => {
        vi.advanceTimersByTime(prismaticFrameMs);

        return getTintedSource(image, mask, colour).image;
      });
    const first = tintLoop();
    const second = tintLoop();
    const colours = new Set(loop.map((colour) => colour.join()));

    expect(second.every((copy, frame) => copy === first[frame])).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(colours.size);
  });
});
