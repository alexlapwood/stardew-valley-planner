import { canvasPrototype } from "../__mocks__/testCanvases";
import { items } from "../data/game/items.json";
import { getKeyMask, keyStep, makeKeyMaskImage } from "./keyMasks";

const clothes = items.mannequin_m.skins.mannequin_m?.turns?.[0]?.clothes;
const body = clothes?.body ?? [0, 0, 0, 0];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the key mask of the mannequins", () => {
  it("gives each keyed sprite of the item data its own place in 1 mask image, and no mask to another sprite", () => {
    const bodyMask = getKeyMask(body);
    const armsMask = getKeyMask(clothes?.arms ?? [0, 0, 0, 0]);

    expect(bodyMask?.image).toBeInstanceOf(HTMLCanvasElement);
    expect(armsMask?.image).toBe(bodyMask?.image);
    expect(armsMask?.x).not.toBe(bodyMask?.x);
    expect(getKeyMask([0, 0, 16, 32])).toBeUndefined();
  });

  it("gives each listed key pixel its key number in the red, fully opaque, and leaves the other pixels clear", () => {
    const image = getKeyMask(body)?.image as HTMLCanvasElement;
    const pixels = new Uint8ClampedArray(image.width * image.height * 4);
    const putImageData = vi.fn();

    vi.spyOn(canvasPrototype, "getContext").mockReturnValue({
      getImageData: () => ({ data: pixels }),
      putImageData,
    } as unknown as CanvasRenderingContext2D);

    makeKeyMaskImage();

    const { x = 0 } = getKeyMask(body) ?? {};
    const [keyX, keyY, key] = clothes?.bodyKeys[0] ?? [0, 0, 0];
    const at = (keyY * image.width + x + keyX) * 4;
    const keyCount = Object.values(items)
      .flatMap(({ skins }) => Object.values(skins))
      .flatMap((skin) => skin?.turns ?? [])
      .reduce(
        (count, turn) =>
          count +
          (turn.clothes?.bodyKeys.length ?? 0) +
          (turn.clothes?.armsKeys.length ?? 0),
        0,
      );

    expect(putImageData).toHaveBeenCalledOnce();
    expect(Array.from(pixels.slice(at, at + 4))).toEqual([
      (key + 1) * keyStep,
      0,
      0,
      255,
    ]);
    expect(
      pixels.filter((alpha, index) => index % 4 === 3 && alpha === 255),
    ).toHaveLength(keyCount);
  });
});
