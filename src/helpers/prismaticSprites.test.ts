import { thing } from "../__mocks__/testHolders";
import { mockTintCanvas } from "../__mocks__/testTint";
import { items } from "../data/game/items.json";
import { getFrameColour } from "./prismaticColour";
import { getPrismaticSource, tintPixels } from "./prismaticSprites";

const tile = { x: 10, y: 20 };
const magicHat = thing("magic_cowboy_hat", tile, 0, { slot: "hat" });
const cowboyHat = thing("cowboy_hat", tile, 0, { slot: "hat" });
const noSprite: TSpriteRect = [0, 0, 0, 0];
const magicFront =
  items.magic_cowboy_hat.skins.magic_cowboy_hat?.icon ?? noSprite;

afterEach(() => {
  vi.restoreAllMocks();
});

describe("tintPixels", () => {
  it("multiplies each channel by the colour, as SpriteBatch does, and keeps the alpha", () => {
    const pixels = Uint8ClampedArray.from([
      255, 255, 255, 255, 200, 100, 50, 128, 0, 0, 0, 0,
    ]);

    tintPixels(pixels, [255, 120, 0]);

    expect([...pixels]).toEqual([
      255, 120, 0, 255, 200, 47, 0, 128, 0, 0, 0, 0,
    ]);
  });
});

describe("getPrismaticSource", () => {
  it("keeps the sprite of the items image for a hat that is not Prismatic", () => {
    const itemsImage = document.createElement("canvas");
    const sprite = items.cowboy_hat.skins.cowboy_hat?.icon ?? noSprite;
    const { getContext } = mockTintCanvas();

    expect(getPrismaticSource(itemsImage, cowboyHat, sprite, 3700)).toEqual({
      image: itemsImage,
      sprite,
    });
    expect(getContext).not.toHaveBeenCalled();
  });

  it("gives a Prismatic hat a copy of its sprite in the colour of the frame of the time", () => {
    const itemsImage = document.createElement("canvas");
    const { context } = mockTintCanvas();
    const source = getPrismaticSource(itemsImage, magicHat, magicFront, 3750);
    const [red, green, blue] = getFrameColour(37);

    expect(source.image).not.toBe(itemsImage);
    expect(source.sprite).toEqual([0, 0, 20, 20]);
    expect(context.drawImage).toHaveBeenCalledWith(
      itemsImage,
      ...magicFront,
      0,
      0,
      20,
      20,
    );
    expect(context.putImageData.mock.calls[0]?.[0]).toEqual({
      data: Uint8ClampedArray.from([red, green, blue, 255]),
    });
  });

  it("tints each sprite 1 time for each frame, and draws the first colour with no time", () => {
    const itemsImage = document.createElement("canvas");
    const { getContext } = mockTintCanvas();
    const imageAt = (time?: number) =>
      getPrismaticSource(itemsImage, magicHat, magicFront, time).image;
    const first = imageAt();

    expect(imageAt(99)).toBe(first);
    expect(imageAt(9000)).toBe(first);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(imageAt(100)).not.toBe(first);
    expect(getContext).toHaveBeenCalledTimes(2);
  });

  it("draws the sprite as it is when it cannot tint it", () => {
    const itemsImage = document.createElement("canvas");

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);

    const source = getPrismaticSource(itemsImage, magicHat, magicFront, 0);

    expect(source.image).toBe(itemsImage);
    expect(source.sprite).toEqual(magicFront);
  });
});
